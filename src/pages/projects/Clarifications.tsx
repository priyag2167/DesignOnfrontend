import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import { useApi, useCan } from '../../hooks/useApi';
import { api, download, errorMessage } from '../../services/apiClient';
import { saved, useAction } from '../../hooks/useAction';
import { Panel, Empty, Badge, Loading, ErrorState, Notice } from '../../components/common/UI';
import { FormDialog } from '../../components/forms/FormDialog';
import { Icon } from '../../components/common/Icon';
import { BusyStatus, Spinner } from '../../components/common/BusyIndicator';

interface Item {
  id: string;
  question: string;
  answer: string;
  source: string;
  status: string;
}
interface Answer {
  answer: string;
  source: string;
}
interface Group {
  key: string;
  title: string;
  fingerprint: string;
  questions: Item[];
  draft: Answer & { note: string };
}
interface Snapshot {
  revision: number;
  openCount: number;
  groups: Group[];
  resolved: Item[];
}
interface Draft extends Answer {
  fingerprint: string;
}
interface AiDraft extends Answer {
  questionId: string;
  fingerprint: string;
  kind: 'Supported' | 'NeedsInput';
  note: string;
  evidence: { id: string; label: string; text: string }[];
  revision: number;
  answeredQuestions?: number;
  totalQuestions?: number;
}
interface AiStatus {
  available: boolean;
  model: string;
  maxGroups: number;
  note: string;
}
interface AiDraftResponse {
  revision: number;
  drafts: Omit<AiDraft, 'revision'>[];
  usage: { model: string; inputTokens: number; outputTokens: number };
}
const unfinishedPrompt = /\[enter[^\]]*\]|\bTODO\b|^(unknown|TBC|TBD|to be confirmed)[.!]?$/i;
const missing = (answer: Answer) => {
  const items: string[] = [];
  if (!answer.answer.trim()) items.push('Enter an answer.');
  else if (unfinishedPrompt.test(answer.answer.trim()))
    items.push('Replace unfinished prompts with the verified response.');
  if (!answer.source.trim()) items.push('Add a source or client response reference.');
  return items;
};
const complete = (answer: Answer) => missing(answer).length === 0;

export default function Clarifications({ projectId }: { projectId: string }) {
  const query = useApi<Snapshot>(`/projects/${projectId}/clarifications/review`, true, true);
  const edit = useCan('projects.edit');
  const ai = useApi<AiStatus>(`/projects/${projectId}/clarifications/review/ai-drafts`, edit);
  const action = useAction();
  const [showResolved, setShowResolved] = useState(false);
  const [item, setItem] = useState<Item | 'new' | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [checked, setChecked] = useState<Record<string, string>>({});
  const [revision, setRevision] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState<string | null>(null);
  const [aiError, setAiError] = useState('');
  const [aiDrafts, setAiDrafts] = useState<Record<string, AiDraft>>({});
  const [aiMessage, setAiMessage] = useState('');
  const [aiProgress, setAiProgress] = useState({ completed: 0, total: 0, supported: 0 });
  const stopGeneration = useRef(false);
  const [stopping, setStopping] = useState(false);
  useEffect(
    () => () => {
      stopGeneration.current = true;
    },
    [projectId],
  );
  const data = query.data;
  const groups = data?.groups || [];
  const answerFor = (group: Group): Answer =>
    drafts[group.key]?.fingerprint === group.fingerprint
      ? drafts[group.key]
      : group.questions[0].answer.trim() &&
          group.questions.every(
            (q) => q.answer === group.questions[0].answer && q.source === group.questions[0].source,
          )
        ? { answer: group.questions[0].answer, source: group.questions[0].source }
        : { answer: '', source: '' };
  const selected = groups.filter((g) => checked[g.key]);
  const stale =
    Object.keys(checked).length > 0 &&
    (revision !== data?.revision ||
      Object.entries(checked).some(
        ([key, fingerprint]) => !groups.some((g) => g.key === key && g.fingerprint === fingerprint),
      ));
  const allSelected = groups.length > 0 && selected.length === groups.length && !stale;
  const selectedQuestions = selected.reduce((total, group) => total + group.questions.length, 0);
  const incomplete = selected.filter((g) => !complete(answerFor(g)));
  const ready = groups.filter((g) => complete(answerFor(g)));
  const available = groups.filter((g) => g.draft.answer);
  const unanswered = groups.filter(
    (g) => !answerFor(g).answer.trim() || unfinishedPrompt.test(answerFor(g).answer),
  );
  const currentAi = (group: Group) =>
    aiDrafts[group.key]?.fingerprint === group.fingerprint &&
    aiDrafts[group.key]?.revision === data?.revision
      ? aiDrafts[group.key]
      : undefined;
  const aiTargets = (selected.length ? selected : unanswered).filter((g) => !currentAi(g));
  const emptyAiAnswers = groups.filter(
    (g) =>
      currentAi(g)?.kind === 'Supported' &&
      (!answerFor(g).answer.trim() || unfinishedPrompt.test(answerFor(g).answer)),
  );
  const clear = () => {
    setChecked({});
    setRevision(null);
  };
  function change(group: Group, answer: Answer) {
    setDrafts((old) => ({ ...old, [group.key]: { ...answer, fingerprint: group.fingerprint } }));
    setAcknowledged(false);
    setError('');
  }
  function finish(group: Group, inDialog = false) {
    const answer = answerFor(group);
    const field =
      !answer.answer.trim() || missing({ ...answer, source: 'source' }).length
        ? 'answer'
        : 'source';
    const element = document.getElementById(
      `${inDialog ? 'confirm-' : ''}${field}-${group.questions[0].id}`,
    ) as HTMLInputElement | HTMLTextAreaElement | null;
    element?.focus();
    if (field === 'answer' && element) {
      const prompt = unfinishedPrompt.exec(element.value);
      if (prompt) element.setSelectionRange(prompt.index, prompt.index + prompt[0].length);
    }
  }
  function check(group: Group, value: boolean) {
    setChecked((old) => {
      const next = stale ? {} : { ...old };
      if (value) next[group.key] = group.fingerprint;
      else delete next[group.key];
      return next;
    });
    setRevision(data!.revision);
    setAcknowledged(false);
  }
  async function generate(target?: Group) {
    if (!data || generating || !ai.data?.available) return;
    if (!target && stale) return;
    const requested = target ? [target] : aiTargets;
    if (!requested.length) return;
    setGenerating(target?.key || 'all');
    setAiError('');
    setAiMessage('');
    stopGeneration.current = false;
    setStopping(false);
    setAiProgress({ completed: 0, total: requested.length, supported: 0 });
    const batchSize = Math.max(1, Math.min(ai.data.maxGroups || 10, 10));
    let completed = 0;
    let supported = 0;
    try {
      for (let offset = 0; offset < requested.length; offset += batchSize) {
        if (stopGeneration.current) break;
        const batch = requested.slice(offset, offset + batchSize);
        const response = await api.post<AiDraftResponse>(
          `/projects/${projectId}/clarifications/review/ai-drafts`,
          {
            expectedRevision: data.revision,
            items: batch.map((g) => ({
              questionId: g.questions[0].id,
              fingerprint: g.fingerprint,
            })),
          },
          { timeout: 135_000 },
        );
        const responseIds = new Set(response.data.drafts.map((draft) => draft.questionId));
        if (
          response.data.revision !== data.revision ||
          response.data.drafts.length !== batch.length ||
          responseIds.size !== batch.length ||
          !batch.every((group) =>
            response.data.drafts.some(
              (draft) =>
                draft.questionId === group.questions[0].id &&
                draft.fingerprint === group.fingerprint,
            ),
          )
        )
          throw new Error(
            'AI returned an incomplete or changed answer batch. Earlier drafts are preserved; retry the remaining groups.',
          );
        setAiDrafts((old) => {
          const next = { ...old };
          for (const draft of response.data.drafts) {
            const group = batch.find((g) => g.questions[0].id === draft.questionId)!;
            next[group.key] = { ...draft, revision: data.revision };
          }
          return next;
        });
        completed += batch.length;
        supported += response.data.drafts.filter((draft) => draft.kind === 'Supported').length;
        setAiProgress({ completed, total: requested.length, supported });
      }
      setAiMessage(
        `${completed} of ${requested.length} groups generated: ${supported} complete from evidence, ${completed - supported} need additional information.${completed < requested.length ? ' Generation stopped; generate the remaining groups when ready.' : ''} Review the evidence, then use complete answers together or review individual drafts. Existing answers are unchanged.`,
      );
    } catch (err) {
      setAiError(errorMessage(err));
      if (completed)
        setAiMessage(
          `${completed} of ${requested.length} groups generated before the error. Earlier drafts and manual answers are preserved. Generate again to continue with the remaining groups.`,
        );
      void query.refetch();
    } finally {
      setGenerating(null);
    }
  }
  return (
    <>
      <Panel
        title="Questions & clarifications"
        subtitle="Select question groups, enter answers or generate AI drafts, then review and confirm the completed responses."
        action={
          edit && (
            <div className="row-actions">
              <button
                className="text-button"
                disabled={!data?.openCount || action.isPending}
                onClick={() =>
                  action.mutate(() =>
                    download(
                      `/projects/${projectId}/clarifications/email-preview`,
                      'clarification-draft.eml',
                      'post',
                    ),
                  )
                }
              >
                Export client question draft
              </button>
              <button className="text-button" onClick={() => setItem('new')}>
                <Icon name="plus" size={16} />
                Add question
              </button>
            </div>
          )
        }
      >
        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <ErrorState error={query.error} retry={query.refetch} />
        ) : (
          data && (
            <div className="padded quick-answers">
              <div className="quick-answer-summary">
                <span className="icon-tile purple">
                  <Icon name="question" />
                </span>
                <div>
                  <h3>
                    {groups.length
                      ? `${groups.length} ${groups.length === 1 ? 'answer covers' : 'answers cover'} ${data.openCount} open ${data.openCount === 1 ? 'question' : 'questions'}`
                      : 'All questions are resolved'}
                  </h3>
                  <p>
                    Related source questions are kept together. One complete answer can resolve the
                    whole group.
                  </p>
                </div>
                <button className="text-button" onClick={() => setShowResolved(!showResolved)}>
                  {showResolved
                    ? 'Hide resolved answers'
                    : `Resolved answers (${data.resolved.length})`}
                </button>
              </div>
              {edit && groups.length > 0 && (
                <div className="quick-answer-tools">
                  <label className="clarification-select-all">
                    <input
                      type="checkbox"
                      className="review-checkbox"
                      aria-label="Select all question groups"
                      checked={allSelected}
                      ref={(input) => {
                        if (input) input.indeterminate = selected.length > 0 && !allSelected;
                      }}
                      disabled={saving || Boolean(generating)}
                      onChange={() => {
                        if (allSelected) clear();
                        else {
                          setChecked(Object.fromEntries(groups.map((g) => [g.key, g.fingerprint])));
                          setRevision(data.revision);
                        }
                        setAcknowledged(false);
                      }}
                    />
                    Select all question groups ({groups.length})
                  </label>
                  <button
                    className="button"
                    disabled={
                      !ai.data?.available ||
                      !aiTargets.length ||
                      stale ||
                      Boolean(generating) ||
                      saving
                    }
                    onClick={() => void generate()}
                    aria-busy={generating === 'all'}
                  >
                    {generating === 'all' ? <Spinner /> : <Icon name="sparkle" size={18} />}
                    {generating === 'all'
                      ? 'Generating AI drafts…'
                      : selected.length
                        ? `Generate AI answers for selected (${aiTargets.length})`
                        : 'Generate answers with AI'}
                  </button>
                  <button
                    className="button secondary"
                    disabled={!available.length || saving}
                    onClick={() => {
                      const next = { ...drafts };
                      for (const group of available)
                        if (!answerFor(group).answer.trim())
                          next[group.key] = {
                            answer: group.draft.answer,
                            source: group.draft.source,
                            fingerprint: group.fingerprint,
                          };
                      setDrafts(next);
                    }}
                  >
                    <Icon name="autofill" size={18} />
                    Fill from confirmed data
                  </button>
                  <button
                    className="text-button"
                    disabled={!ready.length || saving || Boolean(generating)}
                    onClick={() => {
                      setChecked(Object.fromEntries(ready.map((g) => [g.key, g.fingerprint])));
                      setRevision(data.revision);
                    }}
                  >
                    Check completed answers ({ready.length})
                  </button>
                  <p>
                    Select any groups, including unfinished answers. AI processes every selected
                    group in batches, or all unanswered groups when none are selected. Current AI
                    drafts are kept when continuing after a stopped batch. Add a verified answer and
                    source before confirming.
                  </p>
                </div>
              )}
              {edit && groups.length > 0 && (
                <div
                  className="quick-ai-status"
                  role={generating ? undefined : 'status'}
                  aria-live={generating ? undefined : 'polite'}
                >
                  {generating ? (
                    <BusyStatus
                      title={`Generating answers: ${aiProgress.completed} of ${aiProgress.total} groups processed`}
                    >
                      Reading relevant project records and document passages. You can keep editing
                      answer text.
                    </BusyStatus>
                  ) : ai.isPending ? (
                    <p>Checking AI availability…</p>
                  ) : ai.error ? (
                    <p>
                      Could not check AI availability.{' '}
                      <button className="text-button" onClick={() => void ai.refetch()}>
                        Retry
                      </button>
                    </p>
                  ) : (
                    <p>{ai.data?.note}</p>
                  )}
                  {generating === 'all' && (
                    <button
                      className="text-button"
                      disabled={stopping}
                      onClick={() => {
                        stopGeneration.current = true;
                        setStopping(true);
                      }}
                    >
                      {stopping ? 'Stopping after this batch…' : 'Stop after current batch'}
                    </button>
                  )}
                  {aiMessage && (
                    <Notice tone={aiProgress.completed < aiProgress.total ? 'warning' : 'success'}>
                      {aiMessage}
                    </Notice>
                  )}
                  {emptyAiAnswers.length > 0 && (
                    <button
                      className="button secondary"
                      disabled={saving || Boolean(generating)}
                      onClick={() => {
                        setDrafts((old) => {
                          const next = { ...old };
                          for (const group of emptyAiAnswers)
                            next[group.key] = {
                              ...aiDrafts[group.key],
                              fingerprint: group.fingerprint,
                            };
                          return next;
                        });
                      }}
                    >
                      <Icon name="autofill" size={17} />
                      Use complete AI answers in unfinished fields ({emptyAiAnswers.length})
                    </button>
                  )}
                  {aiError && (
                    <div role="alert">
                      <Notice tone="warning">{aiError}</Notice>
                    </div>
                  )}
                </div>
              )}
              {stale && (
                <Notice tone="warning">
                  The project changed while you were reviewing answers.{' '}
                  <button className="text-button" onClick={clear}>
                    Clear checks and review updated information
                  </button>
                </Notice>
              )}
              {!groups.length && (
                <Notice tone="success">
                  Questions are complete.{' '}
                  <Link to="?tab=pricing">Continue to fees and remaining checks.</Link>
                </Notice>
              )}
              {groups.map((group) => {
                const answer = answerFor(group);
                const valid = complete(answer);
                const problems = missing(answer);
                const isSelected = checked[group.key] === group.fingerprint && !stale;
                const aiDraft = currentAi(group);
                return (
                  <article
                    className={`quick-answer-card ${checked[group.key] && !stale ? 'is-checked' : ''}`}
                    key={group.key}
                    aria-label={group.title}
                  >
                    <div className="quick-answer-heading">
                      {edit && (
                        <input
                          type="checkbox"
                          className="review-checkbox"
                          id={`select-answer-${group.questions[0].id}`}
                          aria-label={`Select answer: ${group.title}`}
                          aria-describedby={
                            !valid ? `answer-help-${group.questions[0].id}` : undefined
                          }
                          checked={isSelected}
                          disabled={saving || Boolean(generating)}
                          onChange={(e) => check(group, e.target.checked)}
                        />
                      )}
                      <div>
                        <h3>
                          {edit ? (
                            <label htmlFor={`select-answer-${group.questions[0].id}`}>
                              {group.title}
                            </label>
                          ) : (
                            group.title
                          )}
                        </h3>
                        <p>
                          {group.questions.length}{' '}
                          {group.questions.length === 1 ? 'question' : 'related questions'} · one
                          answer
                        </p>
                      </div>
                      <span className={`review-state ${valid ? 'done' : ''}`}>
                        {valid
                          ? 'Ready to confirm'
                          : isSelected
                            ? 'Selected · finish answer'
                            : 'Your input needed'}
                      </span>
                    </div>
                    {edit && !valid && (
                      <div
                        className={`quick-answer-help ${isSelected ? 'is-selected' : ''}`}
                        id={`answer-help-${group.questions[0].id}`}
                      >
                        <Icon name={isSelected ? 'edit' : 'info'} size={16} />
                        <p>
                          {isSelected
                            ? `Selected. ${problems.join(' ')}`
                            : 'Select this group to prepare its answer. Confirmation needs an answer and a source reference.'}
                        </p>
                        {isSelected && (
                          <button className="text-button" onClick={() => finish(group)}>
                            Complete answer
                          </button>
                        )}
                      </div>
                    )}
                    <details className="quick-answer-questions" open={group.questions.length === 1}>
                      <summary>
                        Read{' '}
                        {group.questions.length === 1
                          ? 'the original question'
                          : `all ${group.questions.length} questions covered`}
                      </summary>
                      <ul>
                        {group.questions.map((question) => (
                          <li key={question.id}>
                            {question.question}
                            <small>{question.source}</small>
                          </li>
                        ))}
                      </ul>
                    </details>
                    {edit ? (
                      <>
                        <div className="quick-ai-actions">
                          <button
                            className="text-button"
                            disabled={!ai.data?.available || Boolean(generating) || saving}
                            onClick={() => void generate(group)}
                            aria-label={`Generate AI answer: ${group.title}`}
                            aria-busy={generating === group.key}
                          >
                            {generating === group.key ? (
                              <Spinner />
                            ) : (
                              <Icon name="sparkle" size={16} />
                            )}
                            {generating === group.key
                              ? 'Generating…'
                              : aiDraft
                                ? 'Generate again with AI'
                                : 'Generate answer with AI'}
                          </button>
                        </div>
                        {aiDraft && (
                          <section
                            className="quick-ai-draft"
                            aria-label={`AI draft: ${group.title}`}
                          >
                            <div className="quick-ai-draft-title">
                              <Icon name="sparkle" size={17} />
                              <strong>
                                {aiDraft.kind === 'Supported'
                                  ? 'AI draft · check the evidence'
                                  : 'AI draft · information still needed'}
                              </strong>
                            </div>
                            <p className="quick-ai-wording">{aiDraft.answer}</p>
                            {aiDraft.note && <p>{aiDraft.note}</p>}
                            {aiDraft.totalQuestions != null && (
                              <p>
                                {aiDraft.answeredQuestions} of {aiDraft.totalQuestions} source
                                questions fully answered from evidence.
                              </p>
                            )}
                            {aiDraft.evidence.length > 0 && (
                              <details>
                                <summary>Source evidence ({aiDraft.evidence.length})</summary>
                                {aiDraft.evidence.map((source, index) => (
                                  <blockquote key={`${source.id}-${index}`}>
                                    <p>{source.text}</p>
                                    <cite>{source.label}</cite>
                                  </blockquote>
                                ))}
                              </details>
                            )}
                            <button
                              className="button secondary"
                              disabled={saving}
                              onClick={() => change(group, aiDraft)}
                            >
                              <Icon name="autofill" size={16} />
                              {answer.answer ? 'Replace answer with AI draft' : 'Use AI draft'}
                            </button>
                            <small>
                              Not confirmed. Complete any [Enter…] prompt and check the response
                              reference.
                            </small>
                          </section>
                        )}
                        <label
                          className="review-edit-label"
                          htmlFor={`answer-${group.questions[0].id}`}
                        >
                          Your answer
                        </label>
                        <textarea
                          className="review-note"
                          id={`answer-${group.questions[0].id}`}
                          rows={answer.answer.length > 200 ? 5 : 3}
                          maxLength={4000}
                          placeholder="Enter one answer covering the questions above…"
                          value={answer.answer}
                          aria-invalid={
                            isSelected &&
                            problems.length > 0 &&
                            (!answer.answer.trim() ||
                              missing({ ...answer, source: 'source' }).length > 0)
                          }
                          aria-describedby={
                            isSelected && !valid
                              ? `answer-help-${group.questions[0].id}`
                              : undefined
                          }
                          onChange={(e) => change(group, { ...answer, answer: e.target.value })}
                        />
                        <label
                          className="review-edit-label"
                          htmlFor={`source-${group.questions[0].id}`}
                        >
                          Source / client response reference
                        </label>
                        <input
                          className="quick-answer-source"
                          id={`source-${group.questions[0].id}`}
                          maxLength={1000}
                          placeholder="For example: customer email, drawing page, or approved scope decision"
                          value={answer.source}
                          aria-invalid={isSelected && !answer.source.trim()}
                          aria-describedby={
                            isSelected && !valid
                              ? `answer-help-${group.questions[0].id}`
                              : undefined
                          }
                          onChange={(e) => change(group, { ...answer, source: e.target.value })}
                        />
                        <div className="quick-answer-note">
                          <Icon name={group.draft.answer ? 'autofill' : 'question'} size={16} />
                          <p>
                            {aiDraft && answer.answer === aiDraft.answer
                              ? 'AI wording applied. Check the evidence above, complete missing information and verify the response reference before confirming.'
                              : group.draft.note}
                          </p>
                          {group.draft.answer && !answer.answer && (
                            <button
                              className="text-button"
                              onClick={() => change(group, group.draft)}
                            >
                              Use draft
                            </button>
                          )}
                        </div>
                        {group.questions.length === 1 && (
                          <button
                            className="text-button"
                            aria-label={`Review question: ${group.questions[0].question}`}
                            onClick={() => setItem(group.questions[0])}
                          >
                            Answer in a separate window
                            <Icon name="edit" size={14} />
                          </button>
                        )}
                      </>
                    ) : (
                      <p className="muted">
                        An estimator can record and confirm the response for this group.
                      </p>
                    )}
                  </article>
                );
              })}
              {showResolved && (
                <section className="quick-answer-resolved" aria-label="Resolved answers">
                  {data.resolved.map((question) => (
                    <article className="clarification-card" key={question.id}>
                      <div>
                        <h3>{question.question}</h3>
                        <Badge status="Resolved" />
                        <p>{question.answer}</p>
                        <small>{question.source}</small>
                      </div>
                      {edit && (
                        <button
                          className="text-button"
                          aria-label={`Review question: ${question.question}`}
                          onClick={() => setItem(question)}
                        >
                          Edit response
                        </button>
                      )}
                    </article>
                  ))}
                </section>
              )}
              {!groups.length && !data.resolved.length && (
                <Empty
                  title="No questions recorded"
                  description="Record missing information here when needed."
                  icon="question"
                />
              )}
            </div>
          )
        )}
      </Panel>
      {edit && groups.length > 0 && (
        <div
          className={`review-selection-bar ${selected.length ? 'has-selection' : ''}`}
          role="region"
          aria-label="Confirm checked answers"
        >
          <div>
            <strong>
              {selected.length} {selected.length === 1 ? 'answer' : 'answers'} selected ·{' '}
              {selectedQuestions} source {selectedQuestions === 1 ? 'question' : 'questions'}
            </strong>
            <p aria-live="polite">
              {incomplete.length
                ? `Open Confirm checked answers to complete ${incomplete.length} unfinished ${incomplete.length === 1 ? 'response' : 'responses'} before saving.`
                : 'Review the selected answers, then confirm. Unselected groups stay open.'}
            </p>
          </div>
          {incomplete.length > 0 && (
            <button className="text-button" onClick={() => finish(incomplete[0])}>
              Complete next answer
            </button>
          )}
          {selected.length > 0 && (
            <button
              className="text-button"
              disabled={saving || Boolean(generating)}
              onClick={clear}
            >
              Clear checks
            </button>
          )}
          <button
            className="button"
            disabled={
              !selected.length ||
              stale ||
              selectedQuestions > 100 ||
              selected.length > 50 ||
              saving ||
              Boolean(generating)
            }
            onClick={() => {
              setAcknowledged(false);
              setError('');
              setConfirming(true);
            }}
          >
            <Icon name="check" size={17} />
            Confirm checked answers ({selected.length})
          </button>
        </div>
      )}
      {confirming && (
        <Dialog
          open
          fullWidth
          maxWidth="md"
          aria-labelledby="question-confirm-title"
          onClose={() => {
            if (!saving) setConfirming(false);
          }}
        >
          <DialogTitle id="question-confirm-title">
            Confirm {selected.length} {selected.length === 1 ? 'answer' : 'answers'} for{' '}
            {selectedQuestions} {selectedQuestions === 1 ? 'question' : 'questions'}
          </DialogTitle>
          <form
            className="quick-confirm-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!selected.length || !acknowledged || stale || saving) return;
              if (incomplete.length) {
                setError(`${incomplete[0].title}: ${missing(answerFor(incomplete[0])).join(' ')}`);
                finish(incomplete[0], true);
                return;
              }
              setSaving(true);
              setError('');
              try {
                await api.post(`/projects/${projectId}/clarifications/review`, {
                  expectedRevision: revision,
                  acknowledged,
                  items: selected.map((g) => ({
                    questionIds: g.questions.map((q) => q.id),
                    fingerprint: g.fingerprint,
                    ...answerFor(g),
                  })),
                });
                clear();
                setDrafts((old) => {
                  const next = { ...old };
                  for (const group of selected) delete next[group.key];
                  return next;
                });
                setConfirming(false);
                await saved('Checked answers saved. Remaining pricing checks updated.');
              } catch (err) {
                setError(errorMessage(err));
                void query.refetch();
              } finally {
                setSaving(false);
              }
            }}
          >
            <DialogContent>
              <p className="dialog-description">
                Complete or correct the answers below, then confirm that you checked their sources.
                Each answer covers every question in its group and is recorded in the quotation's
                technical basis.
              </p>
              {incomplete.length > 0 && (
                <Notice tone="warning">
                  {incomplete.length}{' '}
                  {incomplete.length === 1 ? 'response needs' : 'responses need'} more information.
                  Replace each [Enter…] prompt with the verified response and add its source. You
                  can edit here, or choose Keep this question open to leave it out of this save.
                </Notice>
              )}
              {selected.map((g) => {
                const answer = answerFor(g);
                const problems = missing(answer);
                return (
                  <section
                    className="quick-answer-confirm"
                    key={g.key}
                    aria-label={`Review answer: ${g.title}`}
                  >
                    <h3>{g.title}</h3>
                    <ul>
                      {g.questions.map((q) => (
                        <li key={q.id}>{q.question}</li>
                      ))}
                    </ul>
                    <label
                      className="review-edit-label"
                      htmlFor={`confirm-answer-${g.questions[0].id}`}
                    >
                      Your answer
                    </label>
                    <textarea
                      className="review-note"
                      id={`confirm-answer-${g.questions[0].id}`}
                      rows={answer.answer.length > 200 ? 5 : 3}
                      maxLength={4000}
                      value={answer.answer}
                      disabled={saving || stale}
                      aria-invalid={
                        !answer.answer.trim() || unfinishedPrompt.test(answer.answer.trim())
                      }
                      aria-describedby={
                        problems.length ? `confirm-help-${g.questions[0].id}` : undefined
                      }
                      onChange={(e) => change(g, { ...answer, answer: e.target.value })}
                    />
                    <label
                      className="review-edit-label"
                      htmlFor={`confirm-source-${g.questions[0].id}`}
                    >
                      Source / client response reference
                    </label>
                    <input
                      className="quick-answer-source"
                      id={`confirm-source-${g.questions[0].id}`}
                      maxLength={1000}
                      value={answer.source}
                      disabled={saving || stale}
                      aria-invalid={!answer.source.trim()}
                      aria-describedby={
                        problems.length ? `confirm-help-${g.questions[0].id}` : undefined
                      }
                      onChange={(e) => change(g, { ...answer, source: e.target.value })}
                    />
                    {problems.length > 0 && (
                      <div
                        className="quick-answer-help is-selected"
                        id={`confirm-help-${g.questions[0].id}`}
                      >
                        <Icon name="warning" size={16} />
                        <p>{problems.join(' ')}</p>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => finish(g, true)}
                        >
                          Complete this response
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      className="text-button"
                      disabled={saving || stale}
                      onClick={() => {
                        check(g, false);
                        setAcknowledged(false);
                        setError('');
                        if (selected.length === 1) setConfirming(false);
                      }}
                    >
                      Keep this question open
                    </button>
                  </section>
                );
              })}
              {error && (
                <div className="review-error" role="alert">
                  {error}
                </div>
              )}
              {stale && (
                <div className="review-error" role="alert">
                  Project information changed. Close this window and review the updated information.
                </div>
              )}
              <label className="review-acknowledgement">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                />
                I checked the sources and each answer covers every question in its group.
              </label>
              {!acknowledged && (
                <p className="quick-confirm-hint">
                  Tick the source acknowledgement above to enable Confirm answers. Unfinished
                  responses will be highlighted before anything is saved.
                </p>
              )}
            </DialogContent>
            <DialogActions>
              <button
                type="button"
                className="button secondary"
                disabled={saving}
                onClick={() => setConfirming(false)}
              >
                Keep reviewing
              </button>
              <button
                type="submit"
                className="button"
                disabled={!selected.length || !acknowledged || stale || saving}
              >
                {saving ? 'Confirming…' : 'Confirm answers'}
                <Icon name="check" size={17} />
              </button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      {item && (
        <FormDialog
          title={item === 'new' ? 'Add clarification question' : 'Record clarification response'}
          fields={[
            { name: 'question', label: 'Question', type: 'textarea', required: true },
            { name: 'answer', label: 'Answer', type: 'textarea' },
            { name: 'source', label: 'Evidence / client response reference', wide: true },
            { name: 'resolved', label: 'Answer verified; resolve this question', type: 'checkbox' },
          ]}
          initial={
            item === 'new'
              ? { answer: '', source: '', resolved: false }
              : {
                  ...item,
                  source: item.answer.trim() ? item.source : '',
                  resolved: item.status === 'Resolved',
                }
          }
          onClose={() => setItem(null)}
          onSubmit={async (v) => {
            if (item === 'new') await api.post(`/projects/${projectId}/clarifications`, v);
            else await api.put(`/projects/${projectId}/clarifications/${item.id}`, v);
            await saved('Clarification saved. Existing quotation approvals have been invalidated.');
          }}
        />
      )}
    </>
  );
}
