import { useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../ConfirmDialog';
import { supabase } from '../../lib/supabase';
import { formatShortDate } from '../../lib/format';

export default function QuestionsTab({
  circleId,
  questions,
  answers,
  memberLookup,
  currentUserId,
  autoOpenCompose,
  onConsumeCompose,
  onRefresh,
}) {
  // Question form state
  const [showForm, setShowForm] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [questionError, setQuestionError] = useState(null);

  // Per-question answer draft & edit state
  const [answerDrafts, setAnswerDrafts] = useState({});
  const [answerSubmittingId, setAnswerSubmittingId] = useState(null);
  const [answerErrors, setAnswerErrors] = useState({});

  const [editingAnswer, setEditingAnswer] = useState(null);
  const [editAnswerBody, setEditAnswerBody] = useState('');
  const [savingAnswerEdit, setSavingAnswerEdit] = useState(false);

  const [acceptBusyId, setAcceptBusyId] = useState(null);
  const [acceptError, setAcceptError] = useState(null);

  // Delete confirmation state ({ type: 'question' | 'answer', item })
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  useEffect(() => {
    if (autoOpenCompose) {
      setEditingQuestion(null);
      setTitle('');
      setBody('');
      setQuestionError(null);
      setShowForm(true);
      onConsumeCompose();
    }
  }, [autoOpenCompose, onConsumeCompose]);

  const answersByQuestion = useMemo(() => {
    const map = new Map();
    for (const answer of answers) {
      const list = map.get(answer.question_id) || [];
      list.push(answer);
      map.set(answer.question_id, list);
    }
    return map;
  }, [answers]);

  const openNewQuestion = () => {
    setEditingQuestion(null);
    setTitle('');
    setBody('');
    setQuestionError(null);
    setShowForm(true);
  };

  const openEditQuestion = (question) => {
    setEditingQuestion(question);
    setTitle(question.title);
    setBody(question.body || '');
    setQuestionError(null);
    setShowForm(true);
  };

  const handleSaveQuestion = async (event) => {
    event.preventDefault();
    setQuestionError(null);

    const cleanTitle = title.trim();
    if (cleanTitle.length < 3) {
      setQuestionError('Question title must be at least 3 characters.');
      return;
    }

    setSavingQuestion(true);
    try {
      if (editingQuestion) {
        const { error } = await supabase
          .from('questions')
          .update({ title: cleanTitle, body: body.trim() })
          .eq('id', editingQuestion.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('questions').insert({
          circle_id: circleId,
          author_id: currentUserId,
          title: cleanTitle,
          body: body.trim(),
        });
        if (error) throw error;
      }

      setShowForm(false);
      setEditingQuestion(null);
      setTitle('');
      setBody('');
      await onRefresh();
    } catch (err) {
      setQuestionError(err.message || 'Could not save question.');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handlePostAnswer = async (event, questionId) => {
    event.preventDefault();
    const draft = (answerDrafts[questionId] || '').trim();
    if (!draft) {
      setAnswerErrors((prev) => ({ ...prev, [questionId]: 'Write an answer before posting.' }));
      return;
    }

    setAnswerSubmittingId(questionId);
    setAnswerErrors((prev) => ({ ...prev, [questionId]: null }));
    try {
      const { error } = await supabase.from('answers').insert({
        question_id: questionId,
        circle_id: circleId,
        author_id: currentUserId,
        body: draft,
      });
      if (error) throw error;
      setAnswerDrafts((prev) => ({ ...prev, [questionId]: '' }));
      await onRefresh();
    } catch (err) {
      setAnswerErrors((prev) => ({
        ...prev,
        [questionId]: err.message || 'Could not post answer.',
      }));
    } finally {
      setAnswerSubmittingId(null);
    }
  };

  const handleSaveAnswerEdit = async (event) => {
    event.preventDefault();
    if (!editingAnswer) return;
    const clean = editAnswerBody.trim();
    if (!clean) return;

    setSavingAnswerEdit(true);
    try {
      const { error } = await supabase
        .from('answers')
        .update({ body: clean })
        .eq('id', editingAnswer.id);
      if (error) throw error;
      setEditingAnswer(null);
      setEditAnswerBody('');
      await onRefresh();
    } catch (err) {
      setAnswerErrors((prev) => ({
        ...prev,
        [editingAnswer.question_id]: err.message || 'Could not update answer.',
      }));
    } finally {
      setSavingAnswerEdit(false);
    }
  };

  const handleToggleAccept = async (question, answerId) => {
    setAcceptBusyId(answerId);
    setAcceptError(null);
    const nextAccepted = question.accepted_answer_id === answerId ? null : answerId;
    try {
      const { error } = await supabase
        .from('questions')
        .update({ accepted_answer_id: nextAccepted })
        .eq('id', question.id);
      if (error) throw error;
      await onRefresh();
    } catch (err) {
      setAcceptError(err.message || 'Could not update accepted answer.');
    } finally {
      setAcceptBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const table = deleteTarget.type === 'question' ? 'questions' : 'answers';
      const { error } = await supabase.from(table).delete().eq('id', deleteTarget.item.id);
      if (error) throw error;
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      setDeleteError(err.message || 'Could not delete item.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="tab-stack">
      <div className="tab-toolbar">
        <div>
          <p className="card-overline">ASK THE CIRCLE</p>
          <p className="muted-small">
            Need a hand? Ask anything practical and mark the most helpful answer as accepted.
          </p>
        </div>
        {!showForm ? (
          <button type="button" className="primary-btn" onClick={openNewQuestion}>
            Post a question <b>+</b>
          </button>
        ) : null}
      </div>

      {acceptError ? (
        <div className="form-error" role="alert">
          {acceptError}
        </div>
      ) : null}

      {showForm ? (
        <section className="glass panel-card" aria-labelledby="question-form-title">
          <div className="panel-head">
            <div>
              <p className="card-overline">
                {editingQuestion ? 'EDIT QUESTION' : 'NEW QUESTION'}
              </p>
              <h2 id="question-form-title">
                {editingQuestion ? 'Update your question' : 'Ask the circle'}
              </h2>
            </div>
            <button type="button" className="mini-btn" onClick={() => setShowForm(false)}>
              Close
            </button>
          </div>

          {questionError ? (
            <div className="form-error" role="alert">
              {questionError}
            </div>
          ) : null}

          <form className="stack-form" onSubmit={handleSaveQuestion}>
            <label className="field">
              <span>Question</span>
              <input
                type="text"
                placeholder="e.g. Can someone review my CV before Friday?"
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
                required
              />
            </label>

            <label className="field">
              <span>Context / details (optional)</span>
              <textarea
                rows={3}
                placeholder="Add any helpful background or what kind of feedback you’re looking for."
                maxLength={2000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </label>

            <div className="action-row">
              <button type="submit" className="primary-btn" disabled={savingQuestion}>
                {savingQuestion
                  ? 'Saving…'
                  : editingQuestion
                    ? 'Save changes'
                    : 'Post question ↗'}
              </button>
              <button
                type="button"
                className="mini-btn"
                onClick={() => setShowForm(false)}
                disabled={savingQuestion}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {questions.length === 0 ? (
        <div className="glass empty-card">
          <p className="muted-copy">
            No questions posted yet. Ask for a quick recommendation, review, or tip!
          </p>
        </div>
      ) : (
        <div className="cards-stack">
          {questions.map((question) => {
            const isQuestionAuthor = question.author_id === currentUserId;
            const authorName = memberLookup.get(question.author_id) || 'Member';
            const qAnswers = answersByQuestion.get(question.id) || [];
            const hasAccepted = Boolean(question.accepted_answer_id);

            return (
              <article key={question.id} className="glass item-card question-card">
                <div className="item-top">
                  <div className="item-badges">
                    <span className={`status-pill ${hasAccepted ? 'live' : 'open'}`}>
                      {hasAccepted ? 'Answered ✓' : 'Open question'}
                    </span>
                    <span className="muted-small">
                      by {authorName} · {formatShortDate(question.created_at)}
                    </span>
                  </div>

                  {isQuestionAuthor ? (
                    <div className="item-actions">
                      <button
                        type="button"
                        className="tiny-action-btn"
                        onClick={() => openEditQuestion(question)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="tiny-action-btn danger"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget({ type: 'question', item: question });
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  ) : null}
                </div>

                <h3>{question.title}</h3>
                {question.body ? <p className="item-body">{question.body}</p> : null}

                <div className="answers-wrap">
                  <p className="card-overline">
                    {qAnswers.length} {qAnswers.length === 1 ? 'ANSWER' : 'ANSWERS'}
                  </p>

                  {qAnswers.length > 0 ? (
                    <ul className="answers-list">
                      {qAnswers.map((answer) => {
                        const isAccepted = question.accepted_answer_id === answer.id;
                        const isAnswerAuthor = answer.author_id === currentUserId;
                        const ansAuthor = memberLookup.get(answer.author_id) || 'Member';
                        const isEditingThis = editingAnswer?.id === answer.id;

                        return (
                          <li
                            key={answer.id}
                            className={`answer-item ${isAccepted ? 'accepted' : ''}`}
                          >
                            <div className="answer-head">
                              <div className="item-badges">
                                <strong>{ansAuthor}</strong>
                                <span className="muted-small">
                                  {formatShortDate(answer.created_at)}
                                </span>
                                {isAccepted ? (
                                  <span className="accepted-badge">✓ Accepted answer</span>
                                ) : null}
                              </div>

                              <div className="item-actions">
                                {isQuestionAuthor ? (
                                  <button
                                    type="button"
                                    className={`tiny-action-btn ${isAccepted ? '' : 'accent'}`}
                                    disabled={acceptBusyId === answer.id}
                                    onClick={() => handleToggleAccept(question, answer.id)}
                                  >
                                    {isAccepted ? 'Unmark accepted' : 'Accept answer'}
                                  </button>
                                ) : null}
                                {isAnswerAuthor && !isEditingThis ? (
                                  <>
                                    <button
                                      type="button"
                                      className="tiny-action-btn"
                                      onClick={() => {
                                        setEditingAnswer(answer);
                                        setEditAnswerBody(answer.body);
                                      }}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      className="tiny-action-btn danger"
                                      onClick={() => {
                                        setDeleteError(null);
                                        setDeleteTarget({ type: 'answer', item: answer });
                                      }}
                                    >
                                      Delete
                                    </button>
                                  </>
                                ) : null}
                              </div>
                            </div>

                            {isEditingThis ? (
                              <form className="stack-form compact-form" onSubmit={handleSaveAnswerEdit}>
                                <textarea
                                  rows={2}
                                  value={editAnswerBody}
                                  onChange={(e) => setEditAnswerBody(e.target.value)}
                                  required
                                />
                                <div className="action-row">
                                  <button
                                    type="submit"
                                    className="primary-btn"
                                    disabled={savingAnswerEdit}
                                  >
                                    {savingAnswerEdit ? 'Saving…' : 'Save'}
                                  </button>
                                  <button
                                    type="button"
                                    className="mini-btn"
                                    onClick={() => setEditingAnswer(null)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </form>
                            ) : (
                              <p className="answer-body">{answer.body}</p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}

                  <form
                    className="answer-compose"
                    onSubmit={(event) => handlePostAnswer(event, question.id)}
                  >
                    <label className="sr-only" htmlFor={`answer-input-${question.id}`}>
                      Write an answer to {question.title}
                    </label>
                    <textarea
                      id={`answer-input-${question.id}`}
                      rows={2}
                      placeholder="Write a helpful answer…"
                      maxLength={2000}
                      value={answerDrafts[question.id] || ''}
                      onChange={(e) =>
                        setAnswerDrafts((prev) => ({ ...prev, [question.id]: e.target.value }))
                      }
                    />
                    {answerErrors[question.id] ? (
                      <div className="form-error" role="alert">
                        {answerErrors[question.id]}
                      </div>
                    ) : null}
                    <div className="answer-compose-foot">
                      <button
                        type="submit"
                        className="mini-btn"
                        disabled={answerSubmittingId === question.id}
                      >
                        {answerSubmittingId === question.id ? 'Posting…' : 'Post answer'}
                      </button>
                    </div>
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget?.type === 'question' ? 'Delete this question?' : 'Delete this answer?'}
        message={
          deleteTarget?.type === 'question'
            ? `Delete “${deleteTarget.item.title}” and all of its answers?`
            : 'Remove your answer from this question?'
        }
        confirmLabel={deleteTarget?.type === 'question' ? 'Delete question' : 'Delete answer'}
        tone="danger"
        busy={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
