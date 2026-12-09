import React, { useState, useEffect, useMemo } from "react";

const ALPHABET = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ";
const MAX_MISTAKES = 8;

/**
 * Dibuja las 8 etapas progresivas del ahorcado según la cantidad de errores:
 * 1: Poste | 2: Lazo | 3: Cabeza | 4: Mano izquierda | 5: Mano derecha
 * 6: Parte del centro del cuerpo (torso) | 7: Pie derecho | 8: Pie izquierdo
 */
function HangmanDrawing({ mistakes }) {
    return (
        <div
            className="hangman-drawing-box"
            aria-label={`Errores: ${mistakes} de ${MAX_MISTAKES}`}
        >
            <svg viewBox="0 0 220 220" className="hangman-svg">
                {/* 1. Poste donde irá colgado */}
                {mistakes >= 1 && (
                    <g stroke="#e2e8f0" strokeWidth="6" strokeLinecap="round">
                        <line x1="25" y1="200" x2="115" y2="200" />
                        <line x1="65" y1="200" x2="65" y2="24" />
                        <line x1="65" y1="24" x2="145" y2="24" />
                        <line x1="65" y1="54" x2="95" y2="24" />
                    </g>
                )}

                {/* 2. Lazo */}
                {mistakes >= 2 && (
                    <line
                        x1="145"
                        y1="24"
                        x2="145"
                        y2="56"
                        stroke="#f59e0b"
                        strokeWidth="4"
                        strokeLinecap="round"
                    />
                )}

                {/* 3. Cabeza */}
                {mistakes >= 3 && (
                    <circle
                        cx="145"
                        cy="76"
                        r="20"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="4"
                    />
                )}

                {/* 4. Mano izquierda */}
                {mistakes >= 4 && (
                    <line
                        x1="145"
                        y1="108"
                        x2="118"
                        y2="132"
                        stroke="#38bdf8"
                        strokeWidth="4"
                        strokeLinecap="round"
                    />
                )}

                {/* 5. Mano derecha */}
                {mistakes >= 5 && (
                    <line
                        x1="145"
                        y1="108"
                        x2="172"
                        y2="132"
                        stroke="#38bdf8"
                        strokeWidth="4"
                        strokeLinecap="round"
                    />
                )}

                {/* 6. Parte del centro del cuerpo (torso) */}
                {mistakes >= 6 && (
                    <line
                        x1="145"
                        y1="96"
                        x2="145"
                        y2="148"
                        stroke="#38bdf8"
                        strokeWidth="4"
                        strokeLinecap="round"
                    />
                )}

                {/* 7. Pie derecho */}
                {mistakes >= 7 && (
                    <line
                        x1="145"
                        y1="148"
                        x2="170"
                        y2="182"
                        stroke="#38bdf8"
                        strokeWidth="4"
                        strokeLinecap="round"
                    />
                )}

                {/* 8. Pie izquierdo */}
                {mistakes >= 8 && (
                    <line
                        x1="145"
                        y1="148"
                        x2="120"
                        y2="182"
                        stroke="#ef4444"
                        strokeWidth="4"
                        strokeLinecap="round"
                    />
                )}
            </svg>
        </div>
    );
}

/**
 * Obtiene el arreglo editable de palabras a partir de `hangmanData`.
 * Soporta tanto `hangmanData.words` (arreglo) como `hangmanData.word` (texto).
 */
function extractEditableWords(hangmanData) {
    if (Array.isArray(hangmanData?.words) && hangmanData.words.length > 0) {
        return hangmanData.words;
    }
    if (typeof hangmanData?.word === "string" && hangmanData.word.trim()) {
        const splitItems = hangmanData.word
            .split(/[\n,;]+/)
            .map((item) => item.trim())
            .filter(Boolean);
        if (splitItems.length > 0) return splitItems;
    }
    return ["EDUCACION"];
}

/**
 * Juego del Ahorcado interactivo con 8 etapas visuales, sin reintentos al perder,
 * soporte para agregar múltiples palabras y resumen final al completar todo el juego.
 */
export default function HangmanGame({
    hangmanData = { word: "EDUCACION", words: ["EDUCACION"], hint: "" },
    isEditMode,
    onUpdateHangman,
    onCompleteGame,
}) {
    const editableWords = useMemo(
        () => extractEditableWords(hangmanData),
        [hangmanData]
    );

    const playableWords = useMemo(() => {
        const cleaned = editableWords
            .map((w) => String(w).trim().toUpperCase().replace(/[^A-ZÑ]/g, ""))
            .filter(Boolean);
        return cleaned.length > 0 ? cleaned : ["EDUCACION"];
    }, [editableWords]);

    const [currentWordIndex, setCurrentWordIndex] = useState(0);
    const [guessedLetters, setGuessedLetters] = useState([]);
    const [wordResults, setWordResults] = useState([]); // { index, word, won, mistakes }
    const [showFinalSummary, setShowFinalSummary] = useState(false);

    useEffect(() => {
        setCurrentWordIndex(0);
        setGuessedLetters([]);
        setWordResults([]);
        setShowFinalSummary(false);
        if (typeof onCompleteGame === "function") {
            onCompleteGame(false);
        }
    }, [playableWords]);

    const activeWord = playableWords[currentWordIndex] || playableWords[0];
    const wordLetters = activeWord.split("");

    const wrongLetters = guessedLetters.filter(
        (letter) => !wordLetters.includes(letter)
    );
    const mistakes = wrongLetters.length;

    const isWon = wordLetters.every((letter) => guessedLetters.includes(letter));
    const isLost = mistakes >= MAX_MISTAKES;
    const isRoundFinished = isWon || isLost;
    const hasNextWord = currentWordIndex < playableWords.length - 1;

    // Registra el resultado de la palabra actual una sola vez al ganar o llegar a 8 errores
    useEffect(() => {
        if (!isRoundFinished) return;
        setWordResults((prev) => {
            const alreadyRecorded = prev.some(
                (item) => item.index === currentWordIndex
            );
            if (alreadyRecorded) return prev;
            return [
                ...prev,
                {
                    index: currentWordIndex,
                    word: activeWord,
                    won: isWon,
                    mistakes,
                },
            ];
        });
    }, [isRoundFinished, currentWordIndex, activeWord, isWon, mistakes]);

    /**
     * Procesa la letra seleccionada por el alumno.
     */
    const handleGuess = (letter) => {
        if (isRoundFinished || showFinalSummary || guessedLetters.includes(letter)) {
            return;
        }
        setGuessedLetters((prev) => [...prev, letter]);
    };

    /**
     * Avanza directamente a la siguiente palabra sin permitir segundas oportunidades en la anterior.
     */
    const handleNextWord = () => {
        if (!hasNextWord) return;
        setCurrentWordIndex((prev) => prev + 1);
        setGuessedLetters([]);
    };

    /**
     * Muestra el resumen final cuando el alumno terminó la última palabra.
     */
    const handleFinishGame = () => {
        setShowFinalSummary(true);
        if (typeof onCompleteGame === "function") {
            onCompleteGame(true);
        }
    };

    /**
     * Actualiza la lista de palabras en modo edición.
     */
    const syncWordsToParent = (nextWords) => {
        onUpdateHangman({
            ...hangmanData,
            words: nextWords,
            word: nextWords.join(", "),
        });
    };

    const handleWordItemChange = (index, value) => {
        const next = [...editableWords];
        next[index] = value.toUpperCase();
        syncWordsToParent(next);
    };

    const handleAddWordField = () => {
        syncWordsToParent([...editableWords, `PALABRA${editableWords.length + 1}`]);
    };

    const handleRemoveWordField = (index) => {
        if (editableWords.length <= 1) return;
        syncWordsToParent(editableWords.filter((_, idx) => idx !== index));
    };

    const hitsCount = wordResults.filter((r) => r.won).length;
    const failedWordsCount = wordResults.filter((r) => !r.won).length;
    const totalMistakesCount = wordResults.reduce(
        (acc, r) => acc + r.mistakes,
        0
    );

    return (
        <section className="card-section hangman-section">
            <h2 className="section-heading">Juego del Ahorcado</h2>

            {isEditMode ? (
                <div className="edit-stack">
                    <span className="field-label">
                        Palabras del ahorcado ({editableWords.length}):
                    </span>

                    <div className="words-edit-grid">
                        {editableWords.map((word, idx) => (
                            <div key={idx} className="word-edit-item">
                                <span className="word-index">{idx + 1}.</span>
                                <input
                                    type="text"
                                    className="dark-input"
                                    value={word}
                                    onChange={(e) => handleWordItemChange(idx, e.target.value)}
                                    placeholder="Palabra"
                                />
                                {editableWords.length > 1 && (
                                    <button
                                        type="button"
                                        className="btn-danger-sm"
                                        onClick={() => handleRemoveWordField(idx)}
                                    >
                                        X
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>

                    <div>
                        <button
                            type="button"
                            className="btn-secondary"
                            onClick={handleAddWordField}
                        >
                            + Agregar palabra
                        </button>
                    </div>

                    <div>
                        <label className="field-label">Pista o ayuda para el alumno:</label>
                        <input
                            type="text"
                            className="dark-input"
                            value={hangmanData?.hint || ""}
                            onChange={(e) =>
                                onUpdateHangman({
                                    ...hangmanData,
                                    hint: e.target.value,
                                })
                            }
                            placeholder="Escribe una pista..."
                        />
                    </div>
                </div>
            ) : (
                <div className="hangman-play-area">
                    <div className="hangman-status-bar">
                        <span>
                            Palabra: <strong>{currentWordIndex + 1}</strong> de{" "}
                            <strong>{playableWords.length}</strong>
                        </span>
                        <span>
                            Errores en esta palabra: <strong>{mistakes}</strong> /{" "}
                            {MAX_MISTAKES}
                        </span>
                        {hangmanData?.hint && (
                            <span>
                                Pista: <strong>{hangmanData.hint}</strong>
                            </span>
                        )}
                    </div>

                    <HangmanDrawing mistakes={mistakes} />

                    <div className="hangman-word-display">
                        {wordLetters.map((letter, idx) => {
                            const revealed = guessedLetters.includes(letter) || isLost;
                            return (
                                <span key={idx} className="hangman-letter-slot">
                                    {revealed ? letter : "_"}
                                </span>
                            );
                        })}
                    </div>

                    {isWon && !showFinalSummary && (
                        <div className="hangman-outcome-box hangman-outcome-win">
                            <p className="game-banner-win">
                                ¡Acierto! Adivinaste la palabra: <strong>{activeWord}</strong>
                            </p>
                            <div className="ws-action-buttons">
                                {hasNextWord ? (
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={handleNextWord}
                                    >
                                        Siguiente palabra →
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={handleFinishGame}
                                    >
                                        Ver resultado final
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {isLost && !showFinalSummary && (
                        <div className="hangman-outcome-box hangman-outcome-lose">
                            <p className="game-banner-lose">
                                Llegaste a los {MAX_MISTAKES} errores y perdiste esta palabra
                                (sin segundas oportunidades). La palabra era:{" "}
                                <strong>{activeWord}</strong>
                            </p>
                            <div className="ws-action-buttons">
                                {hasNextWord ? (
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={handleNextWord}
                                    >
                                        Pasar a la siguiente palabra →
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={handleFinishGame}
                                    >
                                        Ver resultado final
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {!showFinalSummary && (
                        <div className="hangman-keyboard">
                            {ALPHABET.split("").map((letter) => {
                                const isGuessed = guessedLetters.includes(letter);
                                const isCorrectLetter = isGuessed && wordLetters.includes(letter);
                                const isWrongLetter = isGuessed && !wordLetters.includes(letter);

                                let extraClass = "";
                                if (isCorrectLetter) extraClass = "key-correct";
                                if (isWrongLetter) extraClass = "key-wrong";

                                return (
                                    <button
                                        key={letter}
                                        type="button"
                                        disabled={isGuessed || isRoundFinished}
                                        className={`key-btn ${extraClass}`}
                                        onClick={() => handleGuess(letter)}
                                    >
                                        {letter}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {showFinalSummary && (
                        <div className="hangman-summary-box">
                            <h3 className="ws-result-title">
                                Resultado final del Ahorcado
                            </h3>
                            <p className="ws-result-text">
                                Aciertos (palabras adivinadas): <strong>{hitsCount}</strong> de{" "}
                                <strong>{playableWords.length}</strong> | Palabras sin adivinar:{" "}
                                <strong>{failedWordsCount}</strong> | Total de errores:{" "}
                                <strong>{totalMistakesCount}</strong>
                            </p>

                            {wordResults.length > 0 && (
                                <ul className="hangman-detail-list">
                                    {wordResults.map((item) => (
                                        <li key={item.index}>
                                            <strong>{item.word}</strong>:{" "}
                                            {item.won ? "Acierto ✓" : "Sin adivinar ✗"} ({item.mistakes}{" "}
                                            {item.mistakes === 1 ? "error" : "errores"})
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}