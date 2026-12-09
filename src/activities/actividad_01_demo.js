/**
 * Actividad 1: Ciencias y Comprensión General.
 * Incluye lectura introductoria, preguntas numeradas de 4 opciones,
 * sopa de letras de 20 palabras y juego del ahorcado.
 */
export const actividad01Demo = {
    id: "act-01-demo",
    title: "Actividad 01: Ciencias y Comprensión General",
    active: true,
    story: {
        title: "El Ciclo del Agua y los Ecosistemas",
        text: "El agua en la Tierra se encuentra en constante movimiento a través de procesos de evaporación, condensación y precipitación. Este ciclo permite que los ecosistemas terrestres y acuáticos mantengan el equilibrio térmico y biológico necesario para la vida.",
        mediaType: "image",
        mediaUrl: "https://via.placeholder.com/800x360/0f172a/e2e8f0?text=Ilustracion+Ciclo+del+Agua",
    },
    questions: [
        {
            id: "q1",
            text: "¿Cuál es el proceso mediante el cual el agua líquida pasa a estado gaseoso por acción del sol?",
            options: ["Condensación", "Evaporación", "Solidificación", "Filtración"],
            correctIndex: 1,
            mediaType: "none",
            mediaUrl: "",
        },
        {
            id: "q2",
            text: "¿Qué función principal cumple el ciclo hidrológico en los ecosistemas?",
            options: [
                "Eliminar los minerales del suelo",
                "Mantener el equilibrio térmico y biológico",
                "Detener las corrientes oceánicas",
                "Reducir la fotosíntesis",
            ],
            correctIndex: 1,
            mediaType: "none",
            mediaUrl: "",
        },
    ],
    wordSearchWords: [
        "AGUA", "CICLO", "NUBE", "LLUVIA", "SOL",
        "RIO", "MAR", "OCEANO", "VAPOR", "HIELO",
        "BOSQUE", "FAUNA", "FLORA", "TIERRA", "CLIMA",
        "VIENTO", "PLANTA", "OXIGENO", "ENERGIA", "VIDA",
    ],
    hangman: {
        word: "ECOSISTEMA",
        hint: "Conjunto de seres vivos y el medio natural en el que habitan.",
    },
};