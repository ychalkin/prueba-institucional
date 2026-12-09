import React, { useState, useEffect, useMemo } from "react";

const GRID_SIZE = 14;
const ALPHABET = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ";

/**
 * Construye una cuadrícula de sopa de letras de GRID_SIZE x GRID_SIZE
 * colocando de forma horizontal o vertical las palabras limpias y rellenando huecos.
 *
 * @param {Array} words - Lista de palabras candidatas.
 * @returns {{ grid: Array<Array<string>>, placedCellsByWord: Object }}
 */
function buildWordSearchGrid(words) {
    const grid = Array.from({ length: GRID_SIZE }, () =>
        Array.from({ length: GRID_SIZE }, () => "")
    );
    const placedCellsByWord = {};

    const cleanWords = words
        .map((w) => w.trim().toUpperCase().replace(/[^A-ZÑ]/g, ""))
        .filter((w) => w.length >= 2 && w.length <= GRID_SIZE);

    cleanWords.forEach((word, idx) => {
        const horizontal = idx % 2 === 0;
        let placed = false;

        for (let attempt = 0; attempt < 80 && !placed; attempt++) {
            const row = Math.floor(
                Math.random() * (horizontal ? GRID_SIZE : GRID_SIZE - word.length + 1)
            );
            const col = Math.floor(
                Math.random() * (horizontal ? GRID_SIZE - word.length + 1 : GRID_SIZE)
            );

            let canPlace = true;
            for (let i = 0; i < word.length; i++) {
                const r = horizontal ? row : row + i;
                const c = horizontal ? col + i : col;
                if (grid[r][c] !== "" && grid[r][c] !== word[i]) {
                    canPlace = false;
                    break;
                }
            }

            if (canPlace) {
                const coords = [];
                for (let i = 0; i < word.length; i++) {
                    const r = horizontal ? row : row + i;
                    const c = horizontal ? col + i : col;
                    grid[r][c] = word[i];
                    coords.push(`${r}-${c}`);
                }
                placedCellsByWord[word] = coords;
                placed = true;
            }
        }
    });

    // Rellena las celdas libres con letras aleatorias del alfabeto
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            if (grid[r][c] === "") {
                grid[r][c] = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
            }
        }
    }

    return { grid, placedCellsByWord };
}

/**
 * Sopa de letras interactiva con marcado permanente de palabras encontradas
 * en cuadrícula y tabla/lista, más resultado final al completarlas.
 */
export default function WordSearchGame({
    words = [],
    isEditMode,
    onUpdateWords,
    onFinishChange,
}) {
    const [selectedCells, setSelectedCells] = useState([]);
    const [foundWords, setFoundWords] = useState([]);
    const [isFinished, setIsFinished] = useState(false);

    const normalizedWords = useMemo(
        () =>
            words
                .map((w) => w.trim().toUpperCase().replace(/[^A-ZÑ]/g, ""))
                .filter(Boolean),
        [words]
    );

    const uniqueWords = useMemo(
        () => Array.from(new Set(normalizedWords)),
        [normalizedWords]
    );

    const { grid, placedCellsByWord } = useMemo(
        () => buildWordSearchGrid(uniqueWords),
        [uniqueWords]
    );

    useEffect(() => {
        setSelectedCells([]);
        setFoundWords([]);
        setIsFinished(false);
        if (typeof onFinishChange === "function") {
            onFinishChange(false);
        }
    }, [uniqueWords]);

    // Celdas que pertenecen a palabras ya encontradas para dejarlas marcadas
    const permanentlyFoundCellKeys = useMemo(() => {
        const set = new Set();
        foundWords.forEach((word) => {
            const coords = placedCellsByWord[word] || [];
            coords.forEach((key) => set.add(key));
        });
        return set;
    }, [foundWords, placedCellsByWord]);

    /**
     * Alterna la selección de una celda y valida si las letras marcadas forman una palabra.
     */
    const handleCellClick = (row, col) => {
        if (isFinished) return;

        const key = `${row}-${col}`;
        const exists = selectedCells.some((cell) => cell.key === key);

        const updatedSelection = exists
            ? selectedCells.filter((cell) => cell.key !== key)
            : [...selectedCells, { key, row, col, letter: grid[row][col] }];

        const formedString = updatedSelection.map((c) => c.letter).join("");
        const reversedString = [...formedString].reverse().join("");

        const matchedWord = uniqueWords.find(
            (w) =>
                !foundWords.includes(w) && (w === formedString || w === reversedString)
        );

        if (matchedWord) {
            const nextFound = [...foundWords, matchedWord];
            setFoundWords(nextFound);
            setSelectedCells([]);
            if (nextFound.length === uniqueWords.length && uniqueWords.length > 0) {
                setIsFinished(true);
                if (typeof onFinishChange === "function") {
                    onFinishChange(true);
                }
            }
        } else {
            setSelectedCells(updatedSelection);
        }
    };

    /**
     * Modifica el texto de una palabra en la lista editable.
     */
    const handleWordEdit = (index, value) => {
        const updated = [...words];
        updated[index] = value.toUpperCase();
        onUpdateWords(updated);
    };

    /**
     * Añade una palabra extra a la lista de la sopa de letras.
     */
    const handleAddWord = () => {
        onUpdateWords([...words, `NUEVA${words.length + 1}`]);
    };

    /**
     * Elimina una palabra solo si la lista supera el mínimo obligatorio de 20 palabras.
     */
    const handleRemoveWord = (index) => {
        if (words.length <= 20) return;
        onUpdateWords(words.filter((_, idx) => idx !== index));
    };

    const totalWords = uniqueWords.length;
    const foundCount = foundWords.length;
    const missingWords = uniqueWords.filter((w) => !foundWords.includes(w));
    const foundAll = totalWords > 0 && foundCount === totalWords;

    return (
        <section className="card-section wordsearch-section">
            <h2 className="section-heading">
                Sopa de Letras ({foundCount} / {totalWords} encontradas)
            </h2>

            {isEditMode ? (
                <div className="edit-stack">
                    <p className="helper-text">
                        Edita las palabras de la sopa de letras (mínimo obligatorio: 20 palabras).
                    </p>
                    <div className="words-edit-grid">
                        {words.map((word, idx) => (
                            <div key={idx} className="word-edit-item">
                                <span className="word-index">{idx + 1}.</span>
                                <input
                                    type="text"
                                    className="dark-input"
                                    value={word}
                                    onChange={(e) => handleWordEdit(idx, e.target.value)}
                                />
                                {words.length > 20 && (
                                    <button
                                        type="button"
                                        className="btn-danger-sm"
                                        onClick={() => handleRemoveWord(idx)}
                                    >
                                        X
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                    <button type="button" className="btn-secondary" onClick={handleAddWord}>
                        + Agregar Palabra Adicional
                    </button>
                </div>
            ) : (
                <>
                    <div className="wordsearch-layout">
                        <div className="wordsearch-grid">
                            {grid.map((rowArr, rIdx) =>
                                rowArr.map((letter, cIdx) => {
                                    const cellKey = `${rIdx}-${cIdx}`;
                                    const isSelected = selectedCells.some((c) => c.key === cellKey);
                                    const isMarkedFound = permanentlyFoundCellKeys.has(cellKey);

                                    return (
                                        <button
                                            key={cellKey}
                                            type="button"
                                            disabled={isFinished}
                                            className={`ws-cell ${isMarkedFound ? "ws-cell-found" : ""
                                                } ${isSelected ? "ws-cell-selected" : ""}`}
                                            onClick={() => handleCellClick(rIdx, cIdx)}
                                        >
                                            {letter}
                                        </button>
                                    );
                                })
                            )}
                        </div>

                        <div className="wordsearch-bank">
                            <h3 className="bank-title">Tabla de palabras:</h3>
                            <div className="table-responsive">
                                <table className="ws-words-table">
                                    <thead>
                                        <tr>
                                            <th>#</th>
                                            <th>Palabra</th>
                                            <th>Estado</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {uniqueWords.map((word, idx) => {
                                            const isFound = foundWords.includes(word);
                                            return (
                                                <tr
                                                    key={`${word}-${idx}`}
                                                    className={isFound ? "ws-row-found" : "ws-row-pending"}
                                                >
                                                    <td>{idx + 1}</td>
                                                    <td className={isFound ? "word-found" : ""}>{word}</td>
                                                    <td>
                                                        {isFound ? "Encontrada ✓" : "Pendiente"}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {selectedCells.length > 0 && !isFinished && (
                                <div className="ws-action-buttons">
                                    <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={() => setSelectedCells([])}
                                    >
                                        Limpiar selección
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {isFinished && (
                        <div
                            className={`ws-final-result ${foundAll ? "ws-result-complete" : "ws-result-incomplete"
                                }`}
                        >
                            <h3 className="ws-result-title">
                                Resultado final: {foundCount} / {totalWords}
                            </h3>
                            {foundAll ? (
                                <p className="ws-result-text">
                                    ¡Excelente! Encontraste todas las palabras ({foundCount} / {totalWords}).
                                </p>
                            ) : (
                                <div className="ws-result-text">
                                    <p>
                                        Lograste{" "}
                                        <strong>
                                            {foundCount} / {totalWords}
                                        </strong>{" "}
                                        y te faltaron <strong>{missingWords.length}</strong>.
                                    </p>
                                    {missingWords.length > 0 && (
                                        <p className="ws-missing-list">
                                            Palabras faltantes: {missingWords.join(", ")}
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}
        </section>
    );
}