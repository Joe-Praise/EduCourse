import { test, expect, type Page } from '@playwright/test';

/**
 * Module quizzes against a stubbed API: taking one from the lesson player's Quiz
 * tab, and generating one from the Course Builder.
 */

const COURSE_ID = '650000000000000000000001';
const MODULE_1 = '650000000000000000000011';
const MODULE_2 = '650000000000000000000012';
const COURSE_API = `**/api/v1/courses/${COURSE_ID}`;

const json = (body: unknown, status = 200) => ({
	status,
	contentType: 'application/json',
	body: JSON.stringify(body),
});

const course = {
	_id: COURSE_ID, slug: 'site-safety', title: 'Site Safety Fundamentals', description: 'Safe sites.',
	imageCover: '', level: 'Beginner', category: { _id: 'k1', name: 'safety' }, instructors: [],
	price: 0, priceCategory: 'Free', ratingSummary: [], completedLessons: [], completedCourseId: 'cc1',
};
const lesson = (id: string, moduleId: string, title: string) => ({
	_id: id, moduleId, courseId: COURSE_ID, title, url: 'https://www.youtube.com/watch?v=abc', duration: '5:00', lessonIndex: 1,
});
const modules = [
	{ _id: MODULE_1, courseId: COURSE_ID, title: 'Getting started', moduleIndex: 1, lessons: [lesson('650000000000000000000021', MODULE_1, 'Walk-round')] },
	{ _id: MODULE_2, courseId: COURSE_ID, title: 'Working at height', moduleIndex: 2, lessons: [lesson('650000000000000000000022', MODULE_2, 'Ladders')] },
];
const quiz = {
	_id: 'q', moduleIndex: 1, generatedAt: '2026-12-01T00:00:00.000Z',
	questions: [
		{ _id: 'q1', question: 'When do you inspect scaffolding?', options: ['Never', 'Weekly', 'Yearly', 'Once'] },
		{ _id: 'q2', question: 'Who may use the hoist?', options: ['Anyone', 'Visitors', 'Trained staff', 'Nobody'] },
	],
};
const NO_QUIZ = { status: 'success', data: null, generationStatus: 'not_requested' };

async function signIn(page: Page, baseURL: string | undefined, role: string) {
	const user = { _id: 'u1', name: 'Sam', email: 'sam@example.com', role: [role] };
	const appOrigin = new URL(baseURL ?? 'http://localhost:5173').origin;
	await page.route((url) => url.origin !== appOrigin, (route) => route.abort());
	await page.route('**/api/v1/**', (route) => route.fulfill(json({ status: 'success', data: [] })));
	await page.route('**/api/v1/users/checkToken', (route) =>
		route.fulfill(json({ status: 'success', token: 'test-token', data: { user } })),
	);
	await page.route('**/api/v1/users/me', (route) => route.fulfill(json({ status: 'success', data: user })));
	await page.route('**/api/v1/courses/learn/**', (route) => route.fulfill(json({ status: 'success', data: [course] })));
	await page.route(COURSE_API, (route) => route.fulfill(json({ status: 'success', data: [course] })));
	await page.route('**/api/v1/modules?*', (route) => route.fulfill(json({ status: 'success', data: modules })));
	await page.route('**/api/v1/lessons?*', (route) =>
		route.fulfill(json({ status: 'success', data: modules.flatMap((m) => m.lessons) })),
	);
	await page.route(`${COURSE_API}/modules/*/quiz`, (route) => route.fulfill(json(NO_QUIZ)));
	await page.addInitScript((u) => {
		localStorage.setItem('profile', JSON.stringify({ token: 'test-token', user: u }));
	}, user);
}

async function openQuizTab(page: Page) {
	await page.goto(`/courses/site-safety/lecture/${COURSE_ID}`);
	await page.getByRole('tab', { name: 'Quiz' }).click({ timeout: 15_000 });
}

async function openCurriculum(page: Page) {
	await page.goto(`/instructor/courses/${COURSE_ID}/edit`);
	await page.getByRole('button', { name: /Curriculum/ }).first().click({ timeout: 15_000 });
}

test('a learner answers, submits and retakes the module quiz', async ({ page, baseURL }, testInfo) => {
	await signIn(page, baseURL, 'user');
	await page.route(`${COURSE_API}/modules/1/quiz`, (route) =>
		route.fulfill(json({ status: 'success', data: quiz, generationStatus: 'ready' })),
	);
	let submitted: unknown;
	await page.route(`${COURSE_API}/modules/1/quiz/submit`, (route) => {
		submitted = route.request().postDataJSON();
		return route.fulfill(json({
			status: 'success',
			data: { score: 1, total: 2, results: [
				{ questionId: 'q1', correct: true, correctAnswer: 1 },
				{ questionId: 'q2', correct: false, correctAnswer: 2 },
			] },
		}));
	});
	await openQuizTab(page);

	const submit = page.getByRole('button', { name: 'Submit answers' });
	await expect(submit).toBeDisabled();
	await page.getByRole('radio', { name: 'Weekly' }).check();
	await expect(page.getByText('1 of 2 answered')).toBeVisible();
	await expect(submit).toBeDisabled();
	await page.getByRole('radio', { name: 'Anyone' }).check();
	await submit.click();

	await expect(page.getByText('You got 1 of 2 right')).toBeVisible();
	expect(submitted).toEqual({ answers: [{ questionId: 'q1', answer: 1 }, { questionId: 'q2', answer: 0 }] });
	await expect(page.getByText('Correct answer')).toHaveCount(2);
	await expect(page.getByText('Your answer')).toHaveCount(1);
	await page.getByText('You got 1 of 2 right').scrollIntoViewIfNeeded();
	await page.screenshot({ path: testInfo.outputPath('quiz-result.png'), fullPage: true });

	await page.getByRole('button', { name: 'Retake quiz' }).click();
	await expect(page.getByText('0 of 2 answered')).toBeVisible();
	await expect(page.getByText('Correct answer')).toHaveCount(0);
});

test('moving to a lesson in the next module does not replace an open quiz', async ({ page, baseURL }) => {
	await signIn(page, baseURL, 'user');
	await page.route(`${COURSE_API}/modules/1/quiz`, (route) =>
		route.fulfill(json({ status: 'success', data: quiz, generationStatus: 'ready' })),
	);
	await openQuizTab(page);
	await page.getByRole('radio', { name: 'Weekly' }).check();
	await page.getByRole('button', { name: 'Next →' }).click();
	await expect(page.getByText('Lesson 2 / 2')).toBeVisible();
	await expect(page.getByRole('radio', { name: 'Weekly' })).toBeChecked();

	await page.getByRole('combobox', { name: 'Module' }).selectOption({ label: 'Working at height' });
	await expect(page.getByText("There's no quiz for this module yet.")).toBeVisible();
});

test('an instructor generates a quiz and sees when it is ready', async ({ page, baseURL }, testInfo) => {
	await signIn(page, baseURL, 'instructor');
	let state: 'none' | 'pending' | 'ready' = 'none';
	await page.route(`${COURSE_API}/modules/1/quiz`, (route) => {
		if (state === 'none') return route.fulfill(json(NO_QUIZ));
		if (state === 'pending') {
			state = 'ready'; // the next poll sees the finished quiz
			return route.fulfill(json({ status: 'success', data: null, generationStatus: 'pending' }));
		}
		return route.fulfill(json({ status: 'success', data: quiz, generationStatus: 'ready' }));
	});
	await page.route(`${COURSE_API}/modules/1/generate-quiz`, (route) => {
		state = 'pending';
		return route.fulfill(json({ status: 'success' }, 202));
	});
	await openCurriculum(page);

	await page.getByRole('button', { name: 'Generate quiz for Getting started' }).click();
	await expect(page.getByRole('button', { name: 'Generating quiz… for Getting started' })).toBeDisabled();
	await expect(page.getByRole('button', { name: 'Regenerate quiz for Getting started' })).toBeEnabled({ timeout: 15_000 });
	await expect(page.getByText('Quiz ready')).toBeVisible();
	await page.screenshot({ path: testInfo.outputPath('builder.png'), fullPage: true });

	// An unsaved module has nothing on the backend to generate from.
	await page.getByRole('button', { name: 'Add module' }).click();
	await expect(page.getByText('Save the course to generate a quiz')).toHaveCount(1);
});

test('a failed generation request explains itself and can be retried', async ({ page, baseURL }) => {
	await signIn(page, baseURL, 'instructor');
	await page.route(`${COURSE_API}/modules/1/generate-quiz`, (route) =>
		route.fulfill(json({ status: 'error', message: 'Agent service unavailable. Try again shortly.' }, 503)),
	);
	await openCurriculum(page);
	const button = page.getByRole('button', { name: 'Generate quiz for Getting started' });
	await button.click();
	await expect(page.getByText('Agent service unavailable. Try again shortly.')).toBeVisible();
	await expect(button).toBeEnabled();
});

test('saving a course keeps module numbers starting at 1, so quizzes stay attached', async ({ page, baseURL }) => {
	await signIn(page, baseURL, 'instructor');
	const saved: Record<string, number> = {};
	await page.route('**/api/v1/modules/*', (route) => {
		const id = route.request().url().split('/').pop()!;
		saved[id] = route.request().postDataJSON().moduleIndex;
		return route.fulfill(json({ status: 'success', data: {} }));
	});
	await openCurriculum(page);
	await expect(page.getByPlaceholder('Module title')).toHaveCount(2);
	await page.getByRole('button', { name: 'Save changes' }).first().click();
	await expect.poll(() => saved).toEqual({ [MODULE_1]: 1, [MODULE_2]: 2 });
});
