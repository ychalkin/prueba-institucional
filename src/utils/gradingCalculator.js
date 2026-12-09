/**
 * Calcula el total de respuestas correctas (buenas), incorrectas (malas)
 * y la calificación final en escala de 0 a 10 para una evaluación.
 *
 * @param {Array} questions - Lista de preguntas de la actividad activa.
 * @param {Object} userAnswers - Mapa con las opciones elegidas por el alumno { questionId: optionIndex }.
 * @returns {Object} Objeto con { correct, incorrect, total, score }.
 */
export function calculateGrade(questions = [], userAnswers = {}) {
    let correct = 0;
    let incorrect = 0;
    const total = questions.length;

    // Recorre cada pregunta y compara la selección del alumno con el índice correcto
    questions.forEach((question) => {
        const selectedOption = userAnswers[question.id];
        if (selectedOption !== undefined && selectedOption === question.correctIndex) {
            correct += 1;
        } else {
            incorrect += 1;
        }
    });

    // Calcula la nota final sobre 10 evitando división entre cero si no hay preguntas
    const score = total > 0 ? Number(((correct / total) * 10).toFixed(2)) : 0;

    return {
        correct,
        incorrect,
        total,
        score,
    };
}