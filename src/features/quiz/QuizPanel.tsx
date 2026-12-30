import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import {
	getQuizApi,
	submitQuizApi,
	type Quiz,
	type QuizResult,
	type QuizStatus,
} from '../../redux/api/quizApi';
import { Button, Skeleton } from '../../ui';
import { cn } from '../../lib/cn';

export interface QuizModule {
	_id: string;
	title: string;
	moduleIndex: number;
}

interface QuizPanelProps {
	courseId: string;
	modules: ReadonlyArray<QuizModule>;
	/** Module of the lesson being watched; the quiz shown when the tab opens. */
	currentModuleId?: string;
}

/**
 * Quiz tab of the lesson player. The module is fixed when the tab opens and changed
 * only from the picker: a video ending auto-advances the lesson, sometimes into the
 * next module, and that must not swap out a quiz someone is answering.
 */
export const QuizPanel = ({ courseId, modules, currentModuleId }: QuizPanelProps) => {
	const [moduleId, setModuleId] = useState(currentModuleId ?? modules[0]?._id);
	const selected = modules.find((m) => m._id === moduleId) ?? modules[0];

	if (!selected) return <Message>This course has no modules yet.</Message>;

	return (
		<div className='space-y-8'>
			{modules.length > 1 && (
				<label className='flex flex-col gap-2 max-w-md font-body text-sm text-ink-secondary'>
					Module
					<select
						value={selected._id}
						onChange={(e) => setModuleId(e.target.value)}
						className='h-11 px-3 rounded-card bg-bg-raised border border-line-base text-ink-primary focus-visible:outline-none focus-visible:shadow-focus-ring'
					>
						{modules.map((m) => (
							<option key={m._id} value={m._id}>
								{m.title}
							</option>
						))}
					</select>
				</label>
			)}
			<ModuleQuiz key={selected._id} courseId={courseId} moduleIndex={selected.moduleIndex} />
		</div>
	);
};

const Message = ({ children }: { children: ReactNode }) => (
	<div className='flex flex-col items-start gap-4 font-body text-sm text-ink-secondary'>{children}</div>
);

type LoadState =
	| { kind: 'loading' }
	| { kind: 'error'; message: string }
	| { kind: 'loaded'; quiz: Quiz | null; status: QuizStatus };

const ModuleQuiz = ({ courseId, moduleIndex }: { courseId: string; moduleIndex: number }) => {
	const [state, setState] = useState<LoadState>({ kind: 'loading' });
	const [reloads, setReloads] = useState(0);
	const reload = () => setReloads((n) => n + 1);

	useEffect(() => {
		// Quizzes exist only for modules numbered from 1.
		if (moduleIndex < 1) {
			setState({ kind: 'loaded', quiz: null, status: 'not_requested' });
			return;
		}
		let cancelled = false;
		setState({ kind: 'loading' });
		getQuizApi(courseId, moduleIndex).then((res) => {
			if (cancelled) return;
			setState(
				res.error !== undefined
					? { kind: 'error', message: res.error }
					: { kind: 'loaded', quiz: res.quiz, status: res.status },
			);
		});
		return () => {
			cancelled = true;
		};
	}, [courseId, moduleIndex, reloads]);

	if (state.kind === 'loading') {
		return (
			<div role='status' aria-label='Loading quiz' className='space-y-4'>
				<Skeleton height='24px' width='66%' />
				<Skeleton height='48px' />
				<Skeleton height='48px' />
			</div>
		);
	}
	if (state.kind === 'error') {
		return (
			<Message>
				<p role='alert'>{state.message}</p>
				<Button variant='secondary' onClick={reload}>Try again</Button>
			</Message>
		);
	}
	if (!state.quiz) {
		return state.status === 'pending' ? (
			<Message>
				<p>This module&apos;s quiz is being prepared.</p>
				<Button variant='secondary' onClick={reload}>Check again</Button>
			</Message>
		) : (
			<Message>
				<p>There&apos;s no quiz for this module yet.</p>
			</Message>
		);
	}
	return (
		<QuizForm courseId={courseId} moduleIndex={moduleIndex} quiz={state.quiz} onReload={reload} />
	);
};

interface QuizFormProps {
	courseId: string;
	moduleIndex: number;
	quiz: Quiz;
	onReload: () => void;
}

const QuizForm = ({ courseId, moduleIndex, quiz, onReload }: QuizFormProps) => {
	const [answers, setAnswers] = useState<Record<string, number>>({});
	const [result, setResult] = useState<QuizResult | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const answered = Object.keys(answers).length;
	const total = quiz.questions.length;

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		if (submitting || result || answered < total) return;
		setSubmitting(true);
		setError(null);
		const res = await submitQuizApi(
			courseId,
			moduleIndex,
			quiz.questions.map((q) => ({ questionId: q._id, answer: answers[q._id] })),
		);
		setSubmitting(false);
		if (res.error !== undefined) setError(res.error);
		else setResult(res.result);
	};

	const retake = () => {
		setAnswers({});
		setResult(null);
	};

	return (
		<form onSubmit={handleSubmit} className='space-y-10'>
			{quiz.questions.map((q, qIdx) => {
				const graded = result?.results.find((r) => r.questionId === q._id);
				return (
					<fieldset key={q._id} disabled={submitting || !!result} className='min-w-0'>
						<legend className='mb-4 font-display font-semibold text-lg text-ink-primary leading-snug'>
							{qIdx + 1}. {q.question}
						</legend>
						<div className='space-y-2'>
							{q.options.map((option, oIdx) => {
								const chosen = answers[q._id] === oIdx;
								const isCorrect = graded?.correctAnswer === oIdx;
								const isWrongPick = !!graded && chosen && !isCorrect;
								return (
									<label
										key={oIdx}
										className={cn(
											'flex items-center gap-3 min-h-11 px-4 py-3 rounded-card border font-body text-sm text-ink-primary transition-colors',
											!result && 'cursor-pointer hover:border-line-strong',
											chosen ? 'border-clay-500 bg-bg-overlay' : 'border-line-base bg-bg-raised',
											isCorrect && 'border-signal-success',
											isWrongPick && 'border-signal-danger',
										)}
									>
										<input
											type='radio'
											name={q._id}
											checked={chosen}
											onChange={() => setAnswers((a) => ({ ...a, [q._id]: oIdx }))}
											className='shrink-0 accent-clay-500'
										/>
										<span className='flex-1 min-w-0 break-words'>{option}</span>
										{isCorrect && (
											<span className='inline-flex items-center gap-1 text-xs text-ink-secondary'>
												<Check size={14} aria-hidden className='text-signal-success' />
												Correct answer
											</span>
										)}
										{isWrongPick && (
											<span className='inline-flex items-center gap-1 text-xs text-ink-secondary'>
												<X size={14} aria-hidden className='text-signal-danger' />
												Your answer
											</span>
										)}
									</label>
								);
							})}
						</div>
					</fieldset>
				);
			})}

			{error && (
				<div role='alert' className='flex flex-wrap items-center gap-3 font-body text-sm text-ink-primary'>
					<span>{error}</span>
					<Button variant='ghost' size='sm' onClick={onReload}>Reload quiz</Button>
				</div>
			)}

			<div className='flex flex-wrap items-center gap-4'>
				{result ? (
					<>
						<p role='status' className='font-display font-semibold text-xl text-ink-primary'>
							You got {result.score} of {result.total} right
						</p>
						<Button key='retake' variant='secondary' onClick={retake}>Retake quiz</Button>
					</>
				) : (
					<>
						<Button key='submit' type='submit' loading={submitting} disabled={answered < total}>
							Submit answers
						</Button>
						<span className='font-body text-sm text-ink-tertiary tabular-nums'>
							{answered} of {total} answered
						</span>
					</>
				)}
			</div>
		</form>
	);
};
