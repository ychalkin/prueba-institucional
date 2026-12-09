import { actividad01Demo } from "./actividad_01_demo";
import { activity02Lectura } from "./activity_02_lectura";

/**
 * Normaliza una actividad para asegurar que cuente con las banderas de secciones
 * opcionales (`storyEnabled`, `wordSearchEnabled`, `hangmanEnabled`) incluso si proviene
 * de versiones anteriores guardadas en localStorage.
 *
 * @param {Object} activity - Actividad a normalizar.
 * @returns {Object} Actividad normalizada.
 */
export function normalizeActivity(activity) {
    return {
        ...activity,
        storyEnabled:
            activity?.storyEnabled !== undefined ? activity.storyEnabled : true,
        wordSearchEnabled:
            activity?.wordSearchEnabled !== undefined
                ? activity.wordSearchEnabled
                : true,
        hangmanEnabled:
            activity?.hangmanEnabled !== undefined ? activity.hangmanEnabled : true,
    };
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
        active: act.id === targetId,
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
        act.id === updatedActivity.id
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
        .filter((act) => act.id !== targetId)
        .map(normalizeActivity);

    if (filtered.length > 0 && !filtered.some((act) => act.active)) {
        filtered[0] = { ...filtered[0], active: true };
    }
    return filtered;
}