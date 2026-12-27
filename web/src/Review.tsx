import { useEffect, useMemo, useState } from "react";
import type { Bird } from "../../core/src/index";
import { describeAnswer } from "../../core/src/describe";
import { familyName } from "../../core/src/families";
import { Difference, NO_DIFFERENCE, choices, differences } from "../../core/src/lesson";
import { DRILLED, LEARNED, Learning, drill, due, mixUp, nextDue, openPairs, pairIds, pairKey, review } from "./learning";
import { Photo, PhotoManifest, loadPhotos as defaultLoad } from "./Photo";

interface Props {
  birds: Bird[];
  learning: Learning;
  today: string;
  /** Called with the new state after every answer. */
  onLearning: (next: Learning) => void;
  loadPhotos?: () => Promise<PhotoManifest>;
}

export const longDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { timeZone: "UTC", day: "numeric", month: "long" });
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const MAX_DRILL_FACTS = 4;

/** Everything about a bird except its name: what a review question shows. */
function Facts({ bird }: { bird: Bird }) {
  const a = describeAnswer(bird);
  return (
    <dl className="facts">
      <div>
        <dt>Family</dt>
        <dd>
          {a.taxonomy} ({familyName(bird.family)})
        </dd>
      </div>
      {a.facts.map((f) => (
        <div key={f.name}>
          <dt>{f.name}</dt>
          <dd>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A question answered by picking a bird. Once answered the buttons stay, marked, and cannot be pressed again. */
function Options({ legend, options, answer, picked, onPick }: { legend: string; options: Bird[]; answer: Bird; picked?: Bird; onPick: (b: Bird) => void }) {
  return (
    <fieldset className="options">
      <legend>{legend}</legend>
      {options.map((b) => {
        const mark = !picked ? "" : b.id === answer.id ? "right" : b.id === picked.id ? "wrong" : "";
        return (
          <button key={b.id} type="button" className={mark} disabled={!!picked} onClick={() => onPick(b)}>
            {mark === "right" && <span aria-hidden="true">✓ </span>}
            {mark === "wrong" && <span aria-hidden="true">✕ </span>}
            {b.common}
            {mark && <span className="sr-only">{mark === "right" ? " (the answer)" : " (your pick)"}</span>}
          </button>
        );
      })}
    </fieldset>
  );
}

function Apart({ bird, from }: { bird: Bird; from: Bird }) {
  const list = differences(bird, from);
  return (
    <div className="apart">
      <p className="lead">
        The {bird.common} against the {from.common}:
      </p>
      {list.length ? (
        <ul>
          {list.map((d) => (
            <li key={d.trait}>{d.text}</li>
          ))}
        </ul>
      ) : (
        <p>{NO_DIFFERENCE}</p>
      )}
    </div>
  );
}

/** Today's review cards, one at a time. The list is fixed when the page opens, so answering does not reshuffle it. */
function Cards({ birds, byId, learning, today, onLearning, loadPhotos }: Props & { byId: Map<string, Bird> }) {
  const [queue] = useState(() => due(learning, today).flatMap((id) => byId.get(id) ?? []));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<Bird>();
  const bird = queue[at];
  const options = useMemo(() => (bird ? choices(bird, birds, today) : []), [bird, birds, today]);

  if (!bird) {
    const next = nextDue(learning);
    return (
      <div className="done">
        <p>
          <strong>{queue.length ? "All caught up." : "Nothing to review today."}</strong>{" "}
          {next && next > today ? `The next bird is due on ${longDay(next)}.` : !queue.length && !next ? "A bird you miss in the daily game comes here the next day, and keeps coming back until you know it." : ""}
        </p>
      </div>
    );
  }

  const pick = (b: Bird) => {
    setPicked(b);
    const right = b.id === bird.id;
    const next = review(learning, bird.id, right, today);
    onLearning(right ? next : mixUp(next, bird.id, b.id, today));
  };
  const card = learning.cards[bird.id];
  const wait = card ? days(today, card.due) : 0;
  return (
    <div className="card">
      <p className="count">
        Bird {at + 1} of {queue.length}
      </p>
      {/* The words for the photo must not name the bird. */}
      <Photo key={bird.id} bird={bird} load={loadPhotos} alt="The bird to name" />
      <Facts bird={bird} />
      <Options legend="Which bird is this?" options={options} answer={bird} picked={picked} onPick={pick} />
      <div role="status">
        {picked && picked.id === bird.id && (
          <p>
            <strong>Right.</strong> It is the {bird.common}. {card && card.box >= LEARNED ? "That is five in a row: you know this bird, and it leaves the review list." : `It comes back in ${wait} ${wait === 1 ? "day" : "days"}.`}
          </p>
        )}
        {picked && picked.id !== bird.id && (
          <p>
            <strong>Not quite.</strong> This is the {bird.common}, not the {picked.common}. It comes back tomorrow, and the pair is added to the ones you mix up.
          </p>
        )}
      </div>
      {picked && picked.id !== bird.id && <Apart bird={bird} from={picked} />}
      {picked && (
        <button
          type="button"
          className="next" autoFocus
          onClick={() => {
            setPicked(undefined);
            setAt(at + 1);
          }}
        >
          {at + 1 < queue.length ? "Next bird" : "Finish"}
        </button>
      )}
    </div>
  );
}

interface DrillQuestion {
  key: string;
  text: string;
  answer: Bird;
  /** Shown above the question: the bird whose photo is asked about. */
  photoOf?: Bird;
  /** Said once answered. */
  fact: string;
}

/** The questions for a pair: a photo of each bird that has one, then each measured difference. */
export function drillQuestions(a: Bird, b: Bird, withPhoto: (id: string) => boolean): DrillQuestion[] {
  const facts = differences(a, b).filter((d): d is Difference & { question: string; answerId: string } => !!d.question && !!d.answerId);
  return [
    ...[a, b].filter((x) => withPhoto(x.id)).map((x) => ({ key: `photo-${x.id}`, text: "Which bird is this?", answer: x, photoOf: x, fact: `This is the ${x.common}.` })),
    ...facts.slice(0, MAX_DRILL_FACTS).map((d) => {
      const answer = d.answerId === a.id ? a : b;
      const other = answer === a ? b : a;
      // Worded about the bird that is the answer.
      const text = differences(answer, other).find((x) => x.trait === d.trait)!.text;
      return { key: d.trait, text: d.question, answer, fact: `The ${answer.common}. ${text}` };
    }),
  ];
}

function Drill({ a, b, learning, onLearning, loadPhotos, withPhoto, onDone }: { a: Bird; b: Bird; learning: Learning; onLearning: (l: Learning) => void; loadPhotos?: () => Promise<PhotoManifest>; withPhoto: (id: string) => boolean; onDone: () => void }) {
  // Fixed when the drill starts, so a photo list that arrives late does not change the questions under the player.
  const [questions] = useState(() => drillQuestions(a, b, withPhoto));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<Bird>();
  const [right, setRight] = useState(0);
  const q = questions[at];
  const pair = learning.pairs[pairKey(a.id, b.id)];

  return (
    <section className="drill" aria-labelledby="drill-title">
      <h3 id="drill-title">
        {a.common} or {b.common}?
      </h3>
      {q ? (
        <>
          <p className="count">
            Question {at + 1} of {questions.length}
          </p>
          {q.photoOf && <Photo key={q.key} bird={q.photoOf} load={loadPhotos} alt="One of the two birds" />}
          <Options
            legend={q.text}
            options={[a, b]}
            answer={q.answer}
            picked={picked}
            onPick={(bird) => {
              const ok = bird.id === q.answer.id;
              setPicked(bird);
              if (ok) setRight(right + 1);
              onLearning(drill(learning, a.id, b.id, ok));
            }}
          />
          <div role="status">
            {picked && (
              <p>
                <strong>{picked.id === q.answer.id ? "Right." : "No."}</strong> {q.fact}
              </p>
            )}
          </div>
          {picked && (
            <button
              type="button"
              className="next" autoFocus
              onClick={() => {
                setPicked(undefined);
                setAt(at + 1);
              }}
            >
              {at + 1 < questions.length ? "Next question" : "See how you did"}
            </button>
          )}
        </>
      ) : (
        <>
          <p role="status">
            <strong>
              {right} of {questions.length} right.
            </strong>{" "}
            {pair && pair.streak >= DRILLED ? "That settles this pair: it leaves the list until you mix them up again." : `A pair is settled by ${DRILLED} right answers in a row. Drill it again to settle it.`}
          </p>
          <Apart bird={a} from={b} />
          <button type="button" className="next" autoFocus onClick={onDone}>
            Back to review
          </button>
        </>
      )}
    </section>
  );
}

/** The review page: today's cards, then the pairs the player mixes up, each with a drill. */
export function Review(props: Props) {
  const { birds, learning, onLearning, loadPhotos = defaultLoad } = props;
  const byId = useMemo(() => new Map(birds.map((b) => [b.id, b])), [birds]);
  const [drilling, setDrilling] = useState<string>();
  const [photoIds, setPhotoIds] = useState<Set<string>>(() => new Set());

  const pairs = openPairs(learning).flatMap((key) => {
    const [a, b] = pairIds(key).map((id) => byId.get(id));
    return a && b ? [{ key, a, b, pair: learning.pairs[key] }] : [];
  });
  // The photo list is only needed to know which birds a drill can show.
  const wanted = pairs.length > 0;
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    loadPhotos().then(
      (m) => live && setPhotoIds(new Set(m.photos.map((p) => p.id))),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [wanted, loadPhotos]);
  const withPhoto = (id: string) => photoIds.has(id);

  const active = drilling ? pairIds(drilling).map((id) => byId.get(id)) : [];
  if (drilling && active[0] && active[1]) {
    return (
      <article className="review">
        <h2>Drill</h2>
        <Drill key={drilling} a={active[0]} b={active[1]} learning={learning} onLearning={onLearning} loadPhotos={loadPhotos} withPhoto={withPhoto} onDone={() => setDrilling(undefined)} />
      </article>
    );
  }

  return (
    <article className="review">
      <h2>Review</h2>
      <Cards {...props} byId={byId} />
      {pairs.length > 0 && (
        <section className="pairs" aria-labelledby="pairs-title">
          <h3 id="pairs-title">Pairs you mix up</h3>
          <ul>
            {pairs.map(({ key, a, b, pair }) => {
              const can = drillQuestions(a, b, withPhoto).length > 0;
              return (
                <li key={key}>
                  <span>
                    <strong>
                      {a.common} and {b.common}
                    </strong>
                    <span className="times">
                      {" "}
                      mixed up {pair.mixups === 1 ? "once" : `${pair.mixups} times`}
                      {pair.streak > 0 && `, ${pair.streak} of ${DRILLED} right in a row`}
                    </span>
                  </span>
                  {can ? (
                    <button type="button" onClick={() => setDrilling(key)} aria-label={`Drill ${a.common} and ${b.common}`}>
                      Drill
                    </button>
                  ) : (
                    <span className="times">{NO_DIFFERENCE}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </article>
  );
}
