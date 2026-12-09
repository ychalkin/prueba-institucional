import React from "react";
import { exportResultsToExcel } from "../utils/exportToExcel";

/**
 * Muestra la tabla con los resultados de los alumnos (buenas, malas y calificación)
 * y permite exportar los registros a un archivo compatible con Excel (.csv).
 */
export default function ResultsTable({ results, institutionName, onClearResults }) {
    return (
        <section className="card-section results-section">
            <div className="results-header-bar">
                <h2 className="section-heading">Resultados y Calificaciones</h2>
                <div className="results-actions">
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={() => exportResultsToExcel(results, institutionName)}
                    >
                        Exportar a Excel (.csv)
                    </button>
                    {results.length > 0 && (
                        <button
                            type="button"
                            className="btn-danger"
                            onClick={onClearResults}
                        >
                            Limpiar Tabla
                        </button>
                    )}
                </div>
            </div>

            {results.length === 0 ? (
                <p className="helper-text">
                    Aún no hay evaluaciones enviadas por los alumnos.
                </p>
            ) : (
                <div className="table-responsive">
                    <table className="results-table">
                        <thead>
                            <tr>
                                <th>Nombre</th>
                                <th>Grado</th>
                                <th>Grupo</th>
                                <th>Sección</th>
                                <th>Actividad</th>
                                <th>Buenas</th>
                                <th>Malas</th>
                                <th>Calificación</th>
                                <th>Fecha</th>
                            </tr>
                        </thead>
                        <tbody>
                            {results.map((item) => (
                                <tr key={item.id}>
                                    <td>{item.studentName}</td>
                                    <td>{item.grade}</td>
                                    <td>{item.group}</td>
                                    <td>{item.section}</td>
                                    <td>{item.activityTitle}</td>
                                    <td className="cell-good">{item.correct}</td>
                                    <td className="cell-bad">{item.incorrect}</td>
                                    <td className="cell-score">{item.score} / 10</td>
                                    <td>{item.submittedAt}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}