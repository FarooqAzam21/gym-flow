from datetime import date, time, timedelta

from fastapi.testclient import TestClient


def register(client: TestClient, email: str) -> dict:
    response = client.post("/api/v1/auth/register", json={
        "gym_name": f"{email.split('@')[0]} Fitness",
        "owner_full_name": "Workout Owner",
        "email": email,
        "phone": "+92 300 1111111",
        "password": "GymFlow-Secure-Password-12",
    })
    assert response.status_code == 201, response.text
    return response.json()


def headers(owner: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {owner['access_token']}"}


def test_exercise_workout_plan_session_progress_workflows(client: TestClient) -> None:
    owner = register(client, "workout-owner@example.com")
    auth = headers(owner)

    member = client.post("/api/v1/members", headers=auth, json={
        "full_name": "Workout Member",
        "phone": "+92 300 2222222",
        "email": "workout-member@example.com",
    })
    assert member.status_code == 201

    trainer = client.post("/api/v1/staff", headers=auth, json={
        "first_name": "Ali",
        "last_name": "Trainer",
        "email": "ali-trainer@example.com",
        "phone": "+92 300 3333333",
        "designation": "Personal Trainer",
        "employment_type": "full_time",
        "hire_date": date.today().isoformat(),
        "compensation_amount": "50000.00",
    })
    assert trainer.status_code == 200, trainer.text
    trainer_id = trainer.json()["id"]

    assignment = client.post("/api/v1/staff/assignments", headers=auth, json={
        "trainer_id": trainer_id,
        "member_id": member.json()["id"],
        "start_date": date.today().isoformat(),
    })
    assert assignment.status_code == 200, assignment.text

    exercise = client.post("/api/v1/exercises", headers=auth, json={
        "name": "Goblet Squat",
        "description": "Controlled squat",
        "instructions": "Keep the chest tall.",
        "primary_muscle_group": "Quadriceps",
        "secondary_muscle_groups": ["Glutes"],
        "equipment": "Kettlebells",
        "exercise_category": "Strength",
        "difficulty": "beginner",
        "exercise_type": "strength",
        "safety_instructions": "Stop with sharp pain.",
    })
    assert exercise.status_code == 200, exercise.text
    exercise_id = exercise.json()["id"]

    plan = client.post("/api/v1/workout-plans", headers=auth, json={
        "member_id": member.json()["id"],
        "trainer_id": trainer_id,
        "plan_name": "Four Week Strength",
        "goal": "Strength",
        "difficulty": "beginner",
        "duration_weeks": 4,
        "start_date": date.today().isoformat(),
        "status": "active",
        "schedule": [{
            "week_number": 1,
            "day_of_week": "Monday",
            "title": "Lower body",
            "is_rest_day": False,
            "exercises": [{
                "exercise_id": exercise_id,
                "exercise_order": 1,
                "sets": 3,
                "repetitions": 10,
                "weight_target": "20.00",
                "weight_unit": "kg",
                "rest_seconds": 90,
                "target_rpe": "7",
            }],
        }],
    })
    assert plan.status_code == 200, plan.text
    plan_id = plan.json()["id"]
    assert len(plan.json()["schedule"]) == 1

    duplicate = client.post(f"/api/v1/workout-plans/{plan_id}/duplicate", headers=auth)
    assert duplicate.status_code == 200
    assert duplicate.json()["plan_name"].endswith("(Copy)")

    session = client.post("/api/v1/training-sessions", headers=auth, json={
        "member_id": member.json()["id"],
        "trainer_id": trainer_id,
        "plan_id": plan_id,
        "session_title": "Strength Session",
        "scheduled_date": date.today().isoformat(),
        "start_time": "09:00:00",
        "end_time": "10:00:00",
    })
    assert session.status_code == 200, session.text
    session_id = session.json()["id"]

    overlap = client.post("/api/v1/training-sessions", headers=auth, json={
        "member_id": member.json()["id"],
        "trainer_id": trainer_id,
        "session_title": "Overlapping Session",
        "scheduled_date": date.today().isoformat(),
        "start_time": "09:30:00",
        "end_time": "10:30:00",
    })
    assert overlap.status_code == 409

    logs = client.post(f"/api/v1/training-sessions/{session_id}/exercise-logs", headers=auth, json=[{
        "exercise_id": exercise_id,
        "actual_sets": 3,
        "actual_reps": 10,
        "actual_weight": "22.50",
        "weight_unit": "kg",
        "rpe": "8",
        "completion_status": "completed",
    }])
    assert logs.status_code == 200
    completed = client.patch(f"/api/v1/training-sessions/{session_id}", headers=auth, json={"status": "completed"})
    assert completed.status_code == 200

    progress = client.post("/api/v1/member-progress", headers=auth, json={
        "member_id": member.json()["id"],
        "recorded_date": date.today().isoformat(),
        "weight": "80.00",
        "height": "180.00",
        "body_fat_percentage": "18.50",
        "weight_unit": "kg",
        "measurement_unit": "cm",
    })
    assert progress.status_code == 200, progress.text
    assert progress.json()["bmi"] == "24.69"

    history = client.get(f"/api/v1/member-progress?member_id={member.json()['id']}", headers=auth)
    assert history.status_code == 200
    assert history.json()["total"] == 1


def test_exercise_cross_gym_access_and_tenant_isolation(client: TestClient) -> None:
    owner = register(client, "workout-owner-a@example.com")
    other = register(client, "workout-owner-b@example.com")
    auth = headers(owner)
    other_auth = headers(other)
    exercise = client.post("/api/v1/exercises", headers=auth, json={
        "name": "Tenant Squat",
        "primary_muscle_group": "Quadriceps",
        "equipment": "Barbell",
        "exercise_category": "Strength",
    })
    assert exercise.status_code == 200
    detail = client.get(f"/api/v1/exercises/{exercise.json()['id']}", headers=other_auth)
    assert detail.status_code == 404
