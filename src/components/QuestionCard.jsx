import React from "react";

/**
 * Renderiza una pregunta numerada (`1-`, `2-`, ...) con 4 opciones de respuesta
 * y soporte opcional de fotografía o video.
 * En Versión Edición permite editar enunciado, opciones, respuesta correcta y multimedia.
 */
export default function QuestionCard({
    question,
    index,
    selectedOption,
    isEditMode,
    isSubmitted,
    onSelectOption,
    onUpdateQuestion,
    onDeleteQuestion,
}) {
    const questionNumber = `${index + 1}-`;

    /**
     * Actualiza el texto de una opción específica dentro del arreglo de 4 opciones.
     */
    const handleOptionTextChange = (optIndex, newText) => {
        const updatedOptions = [...question.options];
        updatedOptions[optIndex] = newText;
        onUpdateQuestion({ ...question, options: updatedOptions });
    };

    return (
        <article className="question-card">
            {isEditMode ? (
                <div className="edit-stack">
                    <div className="question-edit-header">
                        <span className="question-number-badge">{questionNumber}</span>
                        <input
                            type="text"
                            className="dark-input"
                            value={question.text}
                            onChange={(e) =>
                                onUpdateQuestion({ ...question, text: e.target.value })
                            }
                            placeholder="Enunciado de la pregunta"
                        />
                        <button
                            type="button"
                            className="btn-danger"
                            onClick={() => onDeleteQuestion(question.id)}
                        >
                            Eliminar
                        </button>
                    </div>

                    <div className="options-edit-grid">
                        {question.options.map((opt, optIdx) => (
                            <div key={optIdx} className="option-edit-item">
                                <input
                                    type="radio"
                                    name={`correct-${question.id}`}
                                    checked={question.correctIndex === optIdx}
                                    onChange={() =>
                                        onUpdateQuestion({ ...question, correctIndex: optIdx })
                                    }
                                    title="Marcar como respuesta correcta"
                                />
                                <input
                                    type="text"
                                    className="dark-input"
                                    value={opt}
                                    onChange={(e) =>
                                        handleOptionTextChange(optIdx, e.target.value)
                                    }
                                />
                            </div>
                        ))}
                    </div>

                    <div className="media-edit-row">
                        <div>
                            <label className="field-label">Multimedia opcional:</label>
                            <select
                                className="dark-select"
                                value={question.mediaType || "none"}
                                onChange={(e) =>
                                    onUpdateQuestion({ ...question, mediaType: e.target.value })
                                }
                            >
                                <option value="none">Ninguno</option>
                                <option value="image">Foto</option>
                                <option value="video">Video</option>
                            </select>
                        </div>
                        {question.mediaType && question.mediaType !== "none" && (
                            <div className="media-url-grow">
                                <label className="field-label">URL del archivo:</label>
                                <input
                                    type="text"
                                    className="dark-input"
                                    value={question.mediaUrl || ""}
                                    onChange={(e) =>
                                        onUpdateQuestion({ ...question, mediaUrl: e.target.value })
                                    }
                                    placeholder="https://..."
                                />
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="question-student-view">
                    <p className="question-prompt">
                        <span className="question-number">{questionNumber}</span> {question.text}
                    </p>

                    {question.mediaType === "image" && question.mediaUrl && (
                        <div className="media-container">
                            <img
                                src={question.mediaUrl}
                                alt={`Recurso pregunta ${index + 1}`}
                                className="question-media-img"
                            />
                        </div>
                    )}

                    {question.mediaType === "video" && question.mediaUrl && (
                        <div className="media-container">
                            <video
                                src={question.mediaUrl}
                                controls
                                className="question-media-video"
                            />
                        </div>
                    )}

                    <div className="options-list">
                        {question.options.map((optionText, optIdx) => {
                            const isSelected = selectedOption === optIdx;
                            let statusClass = "";
                            if (isSubmitted) {
                                if (optIdx === question.correctIndex) {
                                    statusClass = "option-correct";
                                } else if (isSelected) {
                                    statusClass = "option-incorrect";
                                }
                            }

                            return (
                                <label
                                    key={optIdx}
                                    className={`option-label ${isSelected ? "option-selected" : ""} ${statusClass}`}
                                >
                                    <input
                                        type="radio"
                                        name={`question-${question.id}`}
                                        checked={isSelected}
                                        disabled={isSubmitted}
                                        onChange={() => onSelectOption(question.id, optIdx)}
                                    />
                                    <span>{optionText}</span>
                                </label>
                            );
                        })}
                    </div>
                </div>
            )}
        </article>
    );
}