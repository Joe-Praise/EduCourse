import { axiosInstance as API } from './utils';
import { handleApiError } from '../../util/helperFunctions/helper';

/**
 * Module quizzes. Backend: `aiTriggerController.ts`. `moduleIndex` is the module's
 * stored index (starts at 1), not its position on screen.
 */

export type QuizStatus = 'not_requested' | 'pending' | 'ready' | 'failed';

export interface QuizQuestion {
	_id: string;
	question: string;
	options: string[];
}

export interface Quiz {
	_id: string;
	moduleIndex: number;
	generatedAt: string;
	questions: QuizQuestion[];
}

export interface QuizResult {
	score: number;
	total: number;
	results: Array<{ questionId: string; correct: boolean; correctAnswer: number }>;
}

export interface QuizAnswer {
	questionId: string;
	answer: number;
}

interface Failure {
	error: string;
}

const quizPath = (courseId: string, moduleIndex: number) =>
	`/api/v1/courses/${courseId}/modules/${moduleIndex}`;

const toFailure = async (error: unknown): Promise<Failure> => ({
	error: (await handleApiError(error)).error,
});

export const getQuizApi = async (
	courseId: string,
	moduleIndex: number,
): Promise<{ error?: undefined; quiz: Quiz | null; status: QuizStatus } | Failure> => {
	try {
		const { data } = await API.get(`${quizPath(courseId, moduleIndex)}/quiz`);
		return { quiz: data.data ?? null, status: data.generationStatus };
	} catch (error) {
		return toFailure(error);
	}
};

export const submitQuizApi = async (
	courseId: string,
	moduleIndex: number,
	answers: QuizAnswer[],
): Promise<{ error?: undefined; result: QuizResult } | Failure> => {
	try {
		const { data } = await API.post(`${quizPath(courseId, moduleIndex)}/quiz/submit`, { answers });
		return { result: data.data };
	} catch (error) {
		return toFailure(error);
	}
};

export const generateQuizApi = async (
	courseId: string,
	moduleIndex: number,
): Promise<{ error?: string }> => {
	try {
		await API.post(`${quizPath(courseId, moduleIndex)}/generate-quiz`);
		return {};
	} catch (error) {
		return toFailure(error);
	}
};
