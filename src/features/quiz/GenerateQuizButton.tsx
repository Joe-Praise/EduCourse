import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { generateQuizApi, getQuizApi, type QuizStatus } from '../../redux/api/quizApi';
import { Button } from '../../ui';

const POLL_MS = 5000;

interface GenerateQuizButtonProps {
	courseId: string;
	/** The saved module's stored index. */
	moduleIndex: number;
	moduleTitle: string;
}

/** Course Builder control: generate (or regenerate) one saved module's quiz. */
export const GenerateQuizButton = ({ courseId, moduleIndex, moduleTitle }: GenerateQuizButtonProps) => {
	const [status, setStatus] = useState<QuizStatus | null>(null);
	const [hasQuiz, setHasQuiz] = useState(false);
	const [requesting, setRequesting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Read the status once, then keep polling only while a generation is running.
	// The backend reports an abandoned job as `failed`, which ends the polling.
	useEffect(() => {
		if (status !== null && status !== 'pending') return;
		let cancelled = false;
		let timer: number | undefined;
		const check = async () => {
			const res = await getQuizApi(courseId, moduleIndex);
			if (cancelled) return;
			if (res.error === undefined) {
				setStatus(res.status);
				setHasQuiz(!!res.quiz);
				if (res.status !== 'pending') return;
			} else if (status === null) {
				setStatus('not_requested'); // unknown: still let the instructor generate
				return;
			}
			timer = window.setTimeout(check, POLL_MS);
		};
		if (status === null) check();
		else timer = window.setTimeout(check, POLL_MS);
		return () => {
			cancelled = true;
			window.clearTimeout(timer);
		};
	}, [courseId, moduleIndex, status]);

	const generate = async () => {
		setRequesting(true);
		setError(null);
		const res = await generateQuizApi(courseId, moduleIndex);
		setRequesting(false);
		if (res.error !== undefined) setError(res.error);
		else setStatus('pending');
	};

	const pending = status === 'pending';
	const label = pending ? 'Generating quiz…' : hasQuiz ? 'Regenerate quiz' : 'Generate quiz';
	const note =
		error ??
		(status === 'failed' ? 'The last quiz generation failed. Try again.' : null) ??
		(status === 'ready' ? 'Quiz ready' : null);

	return (
		<div className='flex flex-wrap items-center justify-end gap-x-3 gap-y-1'>
			<span role='status' className='font-body text-xs text-ink-tertiary'>
				{note}
			</span>
			<Button
				variant='ghost'
				size='sm'
				iconLeading={<Sparkles size={12} strokeWidth={2} />}
				disabled={status === null || pending || requesting}
				onClick={generate}
				aria-label={`${label} for ${moduleTitle}`}
			>
				{label}
			</Button>
		</div>
	);
};
