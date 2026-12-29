import { Activity, CalendarDays, Dumbbell, Plus, Search, Trash2, TrendingUp, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Badge, Button, Card, Field, Modal, PageTitle, SelectField, Table, TableHead, TextAreaField } from '../components/dashboard/Ui';
import { useGymData } from '../hooks/useGymData';
import { getApiAccessToken } from '../services/api';
import { memberService } from '../services/memberService';
import { staffService } from '../services/operationsService';
import { workoutService } from '../services/workoutService';
import type {
  ApiExercise,
  ApiProgressRecord,
  ApiTrainingSession,
  ApiWorkoutPlan,
  GymMember,
  ApiStaffMember,
  WorkoutPlan,
} from '../types/gym';

type Tab = 'plans' | 'exercises' | 'sessions' | 'progress';

export function WorkoutsPage() {
  const { data, updateData } = useGymData();
  const backendMode = Boolean(getApiAccessToken());
  const [tab, setTab] = useState<Tab>('plans');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [plans, setPlans] = useState<ApiWorkoutPlan[]>([]);
  const [exercises, setExercises] = useState<ApiExercise[]>([]);
  const [sessions, setSessions] = useState<ApiTrainingSession[]>([]);
  const [progress, setProgress] = useState<ApiProgressRecord[]>([]);
  const [members, setMembers] = useState<GymMember[]>([]);
  const [trainers, setTrainers] = useState<ApiStaffMember[]>([]);
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!backendMode) return;
    setLoading(true);
    Promise.all([
      workoutService.plans({ page: 1, page_size: 100, search: query || undefined }),
      workoutService.exercises({ page: 1, page_size: 100, search: query || undefined }),
      workoutService.sessions({ page: 1, page_size: 100 }),
      workoutService.progress({ page: 1, page_size: 100 }),
      memberService.list({ page: 1, page_size: 100 }),
      staffService.trainers(),
    ]).then(([planResult, exerciseResult, sessionResult, progressResult, memberResult, trainerResult]) => {
      setPlans(planResult.plans);
      setExercises(exerciseResult.exercises);
      setSessions(sessionResult.sessions);
      setProgress(progressResult.records);
      setMembers(memberResult.members);
      setTrainers(trainerResult.staff);
      setError('');
    }).catch((reason) => setError(reason instanceof Error ? reason.message : 'Unable to load training data.'))
      .finally(() => setLoading(false));
  }, [backendMode, query]);

  const createExercise = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await workoutService.createExercise({
        name: String(form.get('name')).trim(),
        description: String(form.get('description')).trim() || null,
        instructions: String(form.get('instructions')).trim() || null,
        primary_muscle_group: String(form.get('muscle')),
        secondary_muscle_groups: [],
        equipment: String(form.get('equipment')),
        exercise_category: String(form.get('category')),
        difficulty: String(form.get('difficulty')),
        exercise_type: 'strength',
        safety_instructions: String(form.get('safety')).trim() || null,
      });
      setModalOpen(false);
      setExercises((await workoutService.exercises({ page: 1, page_size: 100 })).exercises);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to save exercise.'); }
  };

  const createPlan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const start = String(form.get('start_date'));
      await workoutService.createPlan({
        member_id: String(form.get('member_id')),
        trainer_id: String(form.get('trainer_id')),
        plan_name: String(form.get('name')).trim(),
        description: String(form.get('description')).trim() || null,
        goal: String(form.get('goal')),
        difficulty: String(form.get('difficulty')),
        duration_weeks: Number(form.get('duration')),
        start_date: start,
        status: 'draft',
        schedule: [],
      });
      setModalOpen(false);
      setPlans((await workoutService.plans({ page: 1, page_size: 100 })).plans);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to save workout plan.'); }
  };

  const createSession = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await workoutService.createSession({
        member_id: String(form.get('member_id')),
        trainer_id: String(form.get('trainer_id')),
        plan_id: String(form.get('plan_id')) || null,
        session_title: String(form.get('title')).trim(),
        description: String(form.get('description')).trim() || null,
        scheduled_date: String(form.get('scheduled_date')),
        start_time: String(form.get('start_time')),
        end_time: String(form.get('end_time')),
      });
      setModalOpen(false);
      setSessions((await workoutService.sessions({ page: 1, page_size: 100 })).sessions);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to schedule session.'); }
  };

  const createProgress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await workoutService.createProgress({
        member_id: String(form.get('member_id')),
        recorded_date: String(form.get('recorded_date')),
        weight: String(form.get('weight')) || null,
        height: String(form.get('height')) || null,
        body_fat_percentage: String(form.get('body_fat')) || null,
        weight_unit: 'kg',
        measurement_unit: 'cm',
        notes: String(form.get('notes')).trim() || null,
      });
      setModalOpen(false);
      setProgress((await workoutService.progress({ page: 1, page_size: 100 })).records);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to record progress.'); }
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    if (tab === 'exercises') return void createExercise(event);
    if (tab === 'plans') return void createPlan(event);
    if (tab === 'sessions') return void createSession(event);
    return void createProgress(event);
  };

  const mockRemove = (plan: WorkoutPlan) => {
    if (!window.confirm(`Delete the "${plan.name}" workout plan?`)) return;
    updateData((current) => ({ ...current, workouts: current.workouts.filter((item) => item.id !== plan.id) }));
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'plans', label: 'Workout Plans' },
    { id: 'exercises', label: 'Exercise Library' },
    { id: 'sessions', label: 'Training Sessions' },
    { id: 'progress', label: 'Member Progress' },
  ];

  return <>
    <PageTitle title="Workout & Personal Training" description="Build plans, schedule sessions and track member progress." action={<Button variant="primary" icon={<Plus size={16} />} onClick={() => setModalOpen(true)}>
      {tab === 'exercises' ? 'Add exercise' : tab === 'plans' ? 'Create workout plan' : tab === 'sessions' ? 'Schedule session' : 'Record progress'}
    </Button>} />
    {error && <p role="alert" className="mb-4 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-xs text-rose-200">{error}</p>}
    <div className="mb-5 flex flex-wrap gap-2">{tabs.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={`rounded-lg px-3 py-2 text-xs ${tab === item.id ? 'bg-lime-400/10 text-lime-300' : 'text-zinc-500 hover:bg-white/[0.04]'}`}>{item.label}</button>)}</div>

    {loading && backendMode && <Card className="p-12 text-center text-sm text-zinc-500">Loading training data…</Card>}

    {!backendMode ? <>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">{[['Active plans', data.workouts.length], ['Assigned members', new Set(data.workouts.map((plan) => plan.memberId)).size], ['Average progress', data.workouts.length ? `${Math.round(data.workouts.reduce((sum, plan) => sum + plan.progress, 0) / data.workouts.length)}%` : '0%']].map(([label, value]) => <Card key={String(label)} className="flex items-center gap-3 p-4"><span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-400/10 text-violet-300"><Activity size={17} /></span><div><p className="text-[11px] text-zinc-500">{label}</p><p className="mt-0.5 text-lg font-semibold text-white">{value}</p></div></Card>)}</div>
      {tab === 'plans' && <div className="grid gap-4 lg:grid-cols-2">{data.workouts.map((plan) => { const member = data.members.find((item) => item.id === plan.memberId); return <Card key={plan.id} className="p-5"><div className="flex justify-between"><div className="flex gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-lime-400/10 text-lime-300"><Dumbbell size={18} /></span><div><h2 className="text-sm font-semibold text-white">{plan.name}</h2><p className="mt-1 text-xs text-zinc-500"><UserRound size={12} className="mr-1 inline" />{member?.name ?? 'Former member'} · {plan.coach}</p></div></div><button onClick={() => mockRemove(plan)} className="rounded-lg p-2 text-zinc-600 hover:text-rose-300" aria-label={`Delete ${plan.name}`}><Trash2 size={15} /></button></div><div className="mt-4"><Badge tone="blue">{plan.focus}</Badge><p className="mt-3 rounded-xl bg-white/[0.02] p-3 text-xs text-zinc-300">{plan.exercises}</p></div></Card>; })}{!data.workouts.length && <Card className="col-span-full p-12 text-center text-sm text-zinc-500">No workout plans created yet.</Card>}</div>}
      {tab !== 'plans' && <Card className="p-12 text-center text-sm text-zinc-500">This section uses live API data after sign-in.</Card>}
    </> : <>
      {tab === 'plans' && <div className="grid gap-4 lg:grid-cols-2">{plans.map((plan) => <Card key={plan.id} className="p-5"><div className="flex items-start justify-between"><div><h2 className="text-sm font-semibold text-white">{plan.plan_name}</h2><p className="mt-1 text-xs text-zinc-500">{plan.member_name} · {plan.trainer_name}</p></div><Badge tone={plan.status === 'active' ? 'green' : 'blue'}>{plan.status}</Badge></div><p className="mt-4 text-xs text-zinc-400">{plan.goal} · {plan.duration_weeks} weeks</p><div className="mt-4 flex gap-2"><Button onClick={() => void workoutService.duplicatePlan(plan.id).then(() => workoutService.plans({ page: 1, page_size: 100 })).then((result) => setPlans(result.plans))}>Duplicate</Button><Button onClick={() => { if (window.confirm(`Archive "${plan.plan_name}"?`)) void workoutService.archivePlan(plan.id).then(() => setPlans((current) => current.filter((item) => item.id !== plan.id))); }}>Archive</Button></div></Card>)}</div>}
      {tab === 'exercises' && <Card className="overflow-hidden"><div className="flex items-center justify-between border-b border-white/[0.06] p-4"><label className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search exercises" className="bg-transparent text-xs text-white outline-none" /></label></div><Table minWidth="760px"><TableHead><tr>{['Exercise', 'Muscle', 'Equipment', 'Difficulty', 'Type'].map((heading) => <th key={heading} className="px-4 py-3.5 text-left text-xs font-medium first:pl-5">{heading}</th>)}</tr></TableHead><tbody>{exercises.map((exercise) => <tr key={exercise.id} className="border-t border-white/[0.05]"><td className="px-4 py-3.5 pl-5 text-xs font-medium text-zinc-200">{exercise.name}</td><td className="px-4 py-3.5 text-xs text-zinc-400">{exercise.primary_muscle_group}</td><td className="px-4 py-3.5 text-xs text-zinc-400">{exercise.equipment}</td><td className="px-4 py-3.5"><Badge>{exercise.difficulty}</Badge></td><td className="px-4 py-3.5 text-xs text-zinc-500">{exercise.exercise_category}</td></tr>)}</tbody></Table></Card>}
      {tab === 'sessions' && <Card className="overflow-hidden"><Table minWidth="760px"><TableHead><tr>{['Session', 'Member', 'Trainer', 'Date', 'Time', 'Status'].map((heading) => <th key={heading} className="px-4 py-3.5 text-left text-xs font-medium first:pl-5">{heading}</th>)}</tr></TableHead><tbody>{sessions.map((session) => <tr key={session.id} className="border-t border-white/[0.05]"><td className="px-4 py-3.5 pl-5 text-xs font-medium text-zinc-200">{session.session_title}</td><td className="px-4 py-3.5 text-xs text-zinc-400">{session.member_name}</td><td className="px-4 py-3.5 text-xs text-zinc-400">{session.trainer_name}</td><td className="px-4 py-3.5 text-xs text-zinc-500">{session.scheduled_date}</td><td className="px-4 py-3.5 text-xs text-zinc-500">{session.start_time}–{session.end_time}</td><td className="px-4 py-3.5"><Badge>{session.status}</Badge></td></tr>)}</tbody></Table></Card>}
      {tab === 'progress' && <div className="grid gap-4 lg:grid-cols-2">{progress.map((record) => <Card key={record.id} className="p-5"><div className="flex items-start justify-between"><div><p className="text-sm font-semibold text-white">{record.member_name}</p><p className="mt-1 text-xs text-zinc-500">{record.recorded_date}</p></div><TrendingUp size={17} className="text-lime-300" /></div><div className="mt-4 grid grid-cols-3 gap-3"><div className="rounded-xl bg-white/[0.02] p-3"><p className="text-[10px] text-zinc-600">Weight</p><p className="mt-1 text-sm text-zinc-200">{record.weight ?? '—'} {record.weight_unit ?? ''}</p></div><div className="rounded-xl bg-white/[0.02] p-3"><p className="text-[10px] text-zinc-600">BMI</p><p className="mt-1 text-sm text-zinc-200">{record.bmi ?? '—'}</p></div><div className="rounded-xl bg-white/[0.02] p-3"><p className="text-[10px] text-zinc-600">Body fat</p><p className="mt-1 text-sm text-zinc-200">{record.body_fat_percentage ?? '—'}%</p></div></div></Card>)}</div>}
    </>}

    <Modal open={modalOpen} title={tab === 'exercises' ? 'Add exercise' : tab === 'plans' ? 'Create workout plan' : tab === 'sessions' ? 'Schedule training session' : 'Record member progress'} onClose={() => setModalOpen(false)} onSubmit={save} submitLabel="Save" wide>
      {tab === 'exercises' && <div className="grid gap-4 sm:grid-cols-2"><Field label="Exercise name" name="name" required /><SelectField label="Primary muscle" name="muscle" required><option>Chest</option><option>Back</option><option>Shoulders</option><option>Biceps</option><option>Triceps</option><option>Quadriceps</option><option>Hamstrings</option><option>Glutes</option><option>Abs</option><option>Full Body</option><option>Cardio</option></SelectField><SelectField label="Equipment" name="equipment"><option>Dumbbells</option><option>Barbell</option><option>Cable Machine</option><option>Resistance Bands</option><option>Kettlebells</option><option>Bodyweight</option><option>Treadmill</option><option>Other</option></SelectField><SelectField label="Category" name="category"><option>Strength</option><option>Cardio</option><option>Mobility</option><option>Rehabilitation</option></SelectField><SelectField label="Difficulty" name="difficulty"><option>beginner</option><option>intermediate</option><option>advanced</option></SelectField><TextAreaField label="Description" name="description" rows={3} /><TextAreaField label="Instructions" name="instructions" rows={3} /><TextAreaField label="Safety instructions" name="safety" rows={2} /></div>}
      {tab === 'plans' && <div className="grid gap-4 sm:grid-cols-2"><Field label="Plan name" name="name" required /><SelectField label="Member" name="member_id" required><option value="">Select member</option>{members.map((member) => <option key={member.id} value={member.id}>{member.full_name}</option>)}</SelectField><SelectField label="Trainer" name="trainer_id" required><option value="">Select trainer</option>{trainers.map((trainer) => <option key={trainer.id} value={trainer.id}>{trainer.first_name} {trainer.last_name}</option>)}</SelectField><SelectField label="Goal" name="goal"><option>Weight Loss</option><option>Muscle Gain</option><option>Strength</option><option>Endurance</option><option>General Fitness</option><option>Rehabilitation</option></SelectField><SelectField label="Difficulty" name="difficulty"><option>beginner</option><option>intermediate</option><option>advanced</option></SelectField><Field label="Duration weeks" name="duration" type="number" min="1" defaultValue="4" required /><Field label="Start date" name="start_date" type="date" required /><TextAreaField label="Description" name="description" rows={3} className="sm:col-span-2" /></div>}
      {tab === 'sessions' && <div className="grid gap-4 sm:grid-cols-2"><Field label="Session title" name="title" required /><SelectField label="Member" name="member_id" required><option value="">Select member</option>{members.map((member) => <option key={member.id} value={member.id}>{member.full_name}</option>)}</SelectField><SelectField label="Trainer" name="trainer_id" required><option value="">Select trainer</option>{trainers.map((trainer) => <option key={trainer.id} value={trainer.id}>{trainer.first_name} {trainer.last_name}</option>)}</SelectField><SelectField label="Workout plan" name="plan_id"><option value="">Optional plan</option>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.plan_name}</option>)}</SelectField><Field label="Date" name="scheduled_date" type="date" required /><Field label="Start time" name="start_time" type="time" required /><Field label="End time" name="end_time" type="time" required /><TextAreaField label="Description" name="description" rows={3} className="sm:col-span-2" /></div>}
      {tab === 'progress' && <div className="grid gap-4 sm:grid-cols-2"><SelectField label="Member" name="member_id" required><option value="">Select member</option>{members.map((member) => <option key={member.id} value={member.id}>{member.full_name}</option>)}</SelectField><Field label="Recorded date" name="recorded_date" type="date" required /><Field label="Weight (kg)" name="weight" type="number" step="0.01" min="0" /><Field label="Height (cm)" name="height" type="number" step="0.01" min="0" /><Field label="Body fat %" name="body_fat" type="number" step="0.01" min="0" max="100" /><TextAreaField label="Notes" name="notes" rows={3} className="sm:col-span-2" /></div>}
    </Modal>
  </>;
}
