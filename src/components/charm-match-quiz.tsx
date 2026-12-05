"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/lib/catalog";

const questions = [
  {
    prompt: "What’s the mood today?",
    options: [
      { label: "A little playful", category: "panda-and-cute" },
      { label: "Soft and thoughtful", category: "devotional" },
      { label: "Bright and colourful", category: "beaded-and-initials" },
      { label: "Better together", category: "pairs-and-bff" },
    ],
  },
  {
    prompt: "Pick your happy detail.",
    options: [
      { label: "A sweet little face", category: "panda-and-cute" },
      { label: "A meaningful symbol", category: "devotional" },
      { label: "Beads in my favourite colours", category: "beaded-and-initials" },
      { label: "A matching moment", category: "pairs-and-bff" },
    ],
  },
  {
    prompt: "Who’s this charm for?",
    options: [
      { label: "Just me", category: "panda-and-cute" },
      { label: "Someone I love", category: "pairs-and-bff" },
      { label: "A calm reminder", category: "devotional" },
      { label: "My colourful self", category: "beaded-and-initials" },
    ],
  },
];

export function CharmMatchQuiz({ products }: { products: Product[] }) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [match, setMatch] = useState<Product | null>(null);

  function choose(category: string) {
    const updatedAnswers = [...answers, category];
    setAnswers(updatedAnswers);
    if (updatedAnswers.length < questions.length) {
      setQuestionIndex(updatedAnswers.length);
      return;
    }
    const counts = new Map<string, number>();
    for (const answer of updatedAnswers) counts.set(answer, (counts.get(answer) ?? 0) + 1);
    const winningCategory = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    setMatch(products.find((product) => product.categorySlug === winningCategory) ?? products[0] ?? null);
  }

  function reset() {
    setQuestionIndex(0);
    setAnswers([]);
    setMatch(null);
  }

  return (
    <div className="quiz-card">
      {match ? (
        <div className="quiz-result">
          <p className="eyebrow">Your charm match</p>
          <div className="quiz-result-image">
            <Image src={match.image} alt="" fill sizes="160px" />
          </div>
          <h2>{match.name}</h2>
          <p>{match.description}</p>
          <div className="quiz-result-actions">
            <Link className="button button-primary" href={`/products/${match.slug}`}>Meet your match <span aria-hidden="true">↗</span></Link>
            <button type="button" className="text-link quiz-again" onClick={reset}>Take it again</button>
          </div>
        </div>
      ) : (
        <div className="quiz-question" aria-live="polite">
          <p className="eyebrow">Question {questionIndex + 1} of {questions.length}</p>
          <div className="quiz-progress" role="progressbar" aria-label="Quiz progress" aria-valuenow={questionIndex + 1} aria-valuemin={1} aria-valuemax={questions.length}>
            <span style={{ width: `${((questionIndex + 1) / questions.length) * 100}%` }} />
          </div>
          <h2>{questions[questionIndex].prompt}</h2>
          <div className="quiz-options">
            {questions[questionIndex].options.map((option) => (
              <button type="button" key={option.label} onClick={() => choose(option.category)}>{option.label}<span aria-hidden="true">→</span></button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
