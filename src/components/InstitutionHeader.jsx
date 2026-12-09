import React from "react";

/**
 * Muestra el encabezado institucional centrado con el logotipo grande y el nombre.
 * Permite editar el nombre y la imagen del logo solo cuando `isEditMode` es verdadero.
 */
export default function InstitutionHeader({
    config,
    isEditMode,
    onUpdateConfig,
}) {
    /**
     * Actualiza el nombre de la institución mientras el docente escribe.
     */
    const handleNameChange = (e) => {
        onUpdateConfig({ ...config, name: e.target.value });
    };

    /**
     * Lee una imagen seleccionada desde el equipo y la convierte a Base64 para el logo.
     */
    const handleLogoUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            onUpdateConfig({ ...config, logoUrl: reader.result });
        };
        reader.readAsDataURL(file);
    };

    return (
        <header className="institution-header">
            <div className="institution-logo-wrapper">
                <img
                    src={config.logoUrl}
                    alt={`Logo de ${config.name}`}
                    className="institution-logo-img"
                />
            </div>

            {isEditMode ? (
                <div className="institution-edit-controls">
                    <label className="field-label" htmlFor="inst-name-input">
                        Nombre de la Institución:
                    </label>
                    <input
                        id="inst-name-input"
                        type="text"
                        className="dark-input institution-name-input"
                        value={config.name}
                        onChange={handleNameChange}
                        placeholder="Nombre de la institución"
                    />

                    <label className="field-label" htmlFor="inst-logo-input">
                        Cambiar Logotipo Institucional (Archivo o URL):
                    </label>
                    <div className="institution-logo-inputs">
                        <input
                            id="inst-logo-input"
                            type="file"
                            accept="image/*"
                            className="dark-input"
                            onChange={handleLogoUpload}
                        />
                        <input
                            type="text"
                            className="dark-input"
                            value={config.logoUrl}
                            onChange={(e) =>
                                onUpdateConfig({ ...config, logoUrl: e.target.value })
                            }
                            placeholder="O pega la URL de la imagen del logo"
                        />
                    </div>
                </div>
            ) : (
                <h1 className="institution-title">{config.name}</h1>
            )}
        </header>
    );
}