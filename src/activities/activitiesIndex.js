
import { actividad01Demo } from "./actividad_01_demo";
import { activity02Lectura } from "./activity_02_lectura";

/**
 * Normaliza una actividad para que SIEMPRE tenga la forma que espera la interfaz,
 * incluso si viene de versiones anteriores, de localStorage o de Supabase con campos
 * faltantes (null, texto en vez de arreglo, etc.). Así se evitan pantallas en blanco.
 *
 * @param {Object} activity - Actividad a normalizar.
 * @returns {Object} Actividad normalizada.
 */
export function normalizeActivity(activity) {
    const a = activity || {};

    const story = {
        title: "",
        text: "",
        mediaType: "none",
        mediaUrl: "",
        ...(a.story && typeof a.story === "object" ? a.story : {}),
    };

    const hangman = {
        word: "",
        hint: "",
        ...(a.hangman && typeof a.hangman === "object" ? a.hangman : {}),
    };

    const questions = (Array.isArray(a.questions) ? a.questions : []).map(
        (q, idx) => ({
            mediaType: "none",
            mediaUrl: "",
            correctIndex: 0,
            ...q,
            id: q?.id ?? `q-${a.id ?? "x"}-${idx + 1}`,
            text: q?.text ?? "",
            options: Array.isArray(q?.options) ? q.options : ["", "", "", ""],
        })
    );

    return {
        ...a,
        story,
        hangman,
        questions,
        wordSearchWords: Array.isArray(a.wordSearchWords) ? a.wordSearchWords : [],
        storyEnabled: a.storyEnabled !== undefined ? a.storyEnabled : true,
        wordSearchEnabled:
            a.wordSearchEnabled !== undefined ? a.wordSearchEnabled : true,
        hangmanEnabled: a.hangmanEnabled !== undefined ? a.hangmanEnabled : true,
    };
}

/**
 * Garantiza que exactamente UNA actividad esté activa (la primera marcada como activa,
 * o la primera de la lista si ninguna lo está).
 * @param {Array} activities - Lista de actividades.
 * @returns {Array} Lista con una sola actividad activa.
 */
export function ensureSingleActive(activities) {
    if (!Array.isArray(activities) || activities.length === 0) return [];
    const firstActiveIdx = activities.findIndex((act) => act.active);
    const activeIdx = firstActiveIdx === -1 ? 0 : firstActiveIdx;
    return activities.map((act, idx) => ({ ...act, active: idx === activeIdx }));
}

/**
 * Devuelve la lista inicial de actividades registradas en el proyecto.
 * @returns {Array} Arreglo de actividades normalizadas.
 */
export function getInitialActivities() {
    return [actividad01Demo, activity02Lectura].map(normalizeActivity);
}

/**
 * Crea una nueva actividad base lista para editar, incluyendo 20 palabras iniciales
 * y secciones opcionales habilitadas por defecto.
 * @returns {Object} Nueva actividad.
 */
export function createBlankActivity() {
    const timestamp = Date.now();
    return normalizeActivity({
        id: `act-${timestamp}`,
        title: "Nueva Actividad Evaluativa",
        active: false,
        storyEnabled: true,
        wordSearchEnabled: true,
        hangmanEnabled: true,
        story: {
            title: "Título de la Lectura",
            text: "Escribe aquí el texto de lectura o instrucciones para el estudiante.",
            mediaType: "none",
            mediaUrl: "",
        },
        questions: [
            {
                id: `q-${timestamp}-1`,
                text: "Escribe aquí la pregunta número 1",
                options: ["Opción A", "Opción B", "Opción C", "Opción D"],
                correctIndex: 0,
                mediaType: "none",
                mediaUrl: "",
            },
        ],
        wordSearchWords: Array.from({ length: 20 }, (_, i) => `PALABRA${i + 1}`),
        hangman: {
            word: "EDUCACION",
            hint: "Proceso de aprendizaje y formación.",
        },
    });
}

/**
 * Activa la actividad indicada por su ID y desactiva las demás.
 * @param {Array} activities - Lista actual de actividades.
 * @param {string} targetId - ID de la actividad a activar.
 * @returns {Array} Nueva lista de actividades.
 */
export function setActiveActivityById(activities, targetId) {
    return activities.map((act) => ({
        ...normalizeActivity(act),
        active: String(act.id) === String(targetId),
    }));
}

/**
 * Reemplaza una actividad editada dentro de la lista de actividades.
 * @param {Array} activities - Lista actual de actividades.
 * @param {Object} updatedActivity - Actividad con cambios aplicados.
 * @returns {Array} Lista actualizada.
 */
export function updateActivityInList(activities, updatedActivity) {
    return activities.map((act) =>
        String(act.id) === String(updatedActivity.id)
            ? normalizeActivity(updatedActivity)
            : normalizeActivity(act)
    );
}

/**
 * Elimina una actividad por su ID y garantiza que quede al menos una activa si restan actividades.
 * @param {Array} activities - Lista actual de actividades.
 * @param {string} targetId - ID de la actividad a eliminar.
 * @returns {Array} Lista resultante tras eliminar.
 */
export function deleteActivityById(activities, targetId) {
    const filtered = activities
        .filter((act) => String(act.id) !== String(targetId))
        .map(normalizeActivity);

    return ensureSingleActive(filtered);
}
