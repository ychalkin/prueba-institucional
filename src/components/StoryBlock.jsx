import React from "react";

/**
 * Muestra el bloque de lectura o cuento acompañado de fotografía o video.
 * En Versión Edición permite modificar título, texto y recurso multimedia.
 */
export default function StoryBlock({ story, isEditMode, onUpdateStory }) {
    if (!story) return null;

    /**
     * Actualiza un campo específico del objeto de lectura (`title`, `text`, `mediaType` o `mediaUrl`).
     */
    const handleFieldChange = (field, value) => {
        onUpdateStory({
            ...story,
            [field]: value,
        });
    };

    return (
        <section className="card-section story-block">
            <h2 className="section-heading">Lectura Comprensiva</h2>

            {isEditMode ? (
                <div className="edit-stack">
                    <label className="field-label">Título de la lectura:</label>
                    <input
                        type="text"
                        className="dark-input"
                        value={story.title}
                        onChange={(e) => handleFieldChange("title", e.target.value)}
                    />

                    <label className="field-label">Contenido del cuento o lectura:</label>
                    <textarea
                        rows={5}
                        className="dark-textarea"
                        value={story.text}
                        onChange={(e) => handleFieldChange("text", e.target.value)}
                    />

                    <div className="media-edit-row">
                        <div>
                            <label className="field-label">Tipo de recurso:</label>
                            <select
                                className="dark-select"
                                value={story.mediaType}
                                onChange={(e) => handleFieldChange("mediaType", e.target.value)}
                            >
                                <option value="none">Sin multimedia</option>
                                <option value="image">Fotografía / Imagen</option>
                                <option value="video">Video (URL directa / MP4)</option>
                            </select>
                        </div>

                        {story.mediaType !== "none" && (
                            <div className="media-url-grow">
                                <label className="field-label">URL de la imagen o video:</label>
                                <input
                                    type="text"
                                    className="dark-input"
                                    value={story.mediaUrl}
                                    onChange={(e) => handleFieldChange("mediaUrl", e.target.value)}
                                    placeholder="https://..."
                                />
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="story-display">
                    <h3 className="story-title">{story.title}</h3>
                    <p className="story-text">{story.text}</p>

                    {story.mediaType === "image" && story.mediaUrl && (
                        <div className="media-container">
                            <img
                                src={story.mediaUrl}
                                alt={story.title}
                                className="story-media-img"
                            />
                        </div>
                    )}

                    {story.mediaType === "video" && story.mediaUrl && (
                        <div className="media-container">
                            <video
                                src={story.mediaUrl}
                                controls
                                className="story-media-video"
                            />
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}