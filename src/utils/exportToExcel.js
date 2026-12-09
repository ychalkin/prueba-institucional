/**
 * Genera y descarga un archivo .csv compatible con Microsoft Excel
 * (con codificación UTF-8 BOM para conservar tildes y eñes) a partir de los resultados.
 *
 * @param {Array} resultsList - Lista de evaluaciones registradas de los alumnos.
 * @param {string} institutionName - Nombre de la institución para nombrar el archivo descargado.
 */
export function exportResultsToExcel(resultsList = [], institutionName = "Resultados") {
    if (!resultsList.length) {
        alert("No hay resultados registrados para exportar.");
        return;
    }

    // Encabezados de las columnas en Excel
    const headers = [
        "Nombre del Alumno",
        "Grado",
        "Grupo",
        "Sección",
        "Actividad",
        "Buenas",
        "Malas",
        "Calificación (0-10)",
        "Fecha y Hora",
    ];

    // Escapa comillas dobles y envuelve cada dato entre comillas para evitar errores por comas
    const escapeCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

    // Construye cada fila con los datos del estudiante y su calificación
    const rows = resultsList.map((row) => [
        escapeCell(row.studentName),
        escapeCell(row.grade),
        escapeCell(row.group),
        escapeCell(row.section),
        escapeCell(row.activityTitle),
        escapeCell(row.correct),
        escapeCell(row.incorrect),
        escapeCell(row.score),
        escapeCell(row.submittedAt),
    ]);

    // Une encabezados y filas agregando el prefijo \uFEFF para Excel
    const csvContent =
        "\uFEFF" +
        [headers.map(escapeCell).join(","), ...rows.map((r) => r.join(","))].join("\n");

    // Crea el archivo descargable en memoria y ejecuta la descarga automática
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    const cleanName = institutionName.replace(/[^a-zA-Z0-9_-]/g, "_");
    link.href = url;
    link.setAttribute("download", `Calificaciones_${cleanName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}