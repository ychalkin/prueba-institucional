/**
 * Actividad 2: Lectura Comprensiva y Literatura.
 * Incluye bloque de lectura con recurso multimedia, preguntas numeradas,
 * sopa de letras de 20 palabras y juego del ahorcado.
 */
export const activity02Lectura = {
    id: "act-02-lectura",
    title: "Actividad 02: Lectura Comprensiva y Literatura",
    active: false,
    story: {
        title: "El Faro de la Isla Norte",
        text: "Durante décadas, el viejo farero encendía la lámpara de aceite antes del anochecer. Aunque los barcos modernos ya contaban con navegación satelital, la luz del faro seguía siendo un símbolo de esperanza y orientación para los pescadores locales en noches de tormenta.",
        mediaType: "image",
        mediaUrl: "https://via.placeholder.com/800x360/0f172a/e2e8f0?text=El+Faro+de+la+Isla+Norte",
    },
    questions: [
        {
            id: "q2-1",
            text: "¿En qué momento del día encendía el farero la lámpara?",
            options: ["Al mediodía", "Antes del anochecer", "A medianoche", "Al amanecer"],
            correctIndex: 1,
            mediaType: "none",
            mediaUrl: "",
        },
        {
            id: "q2-2",
            text: "¿Para quiénes seguía siendo fundamental la luz del faro?",
            options: [
                "Para los aviones comerciales",
                "Para los pescadores locales en noches de tormenta",
                "Para los turistas de verano",
                "Para los submarinos",
            ],
            correctIndex: 1,
            mediaType: "none",
            mediaUrl: "",
        },
    ],
    wordSearchWords: [
        "FARO", "ISLA", "BARCO", "LUZ", "NOCHE",
        "TORMENTA", "PUERTO", "VELA", "BRUJULA", "MAPA",
        "COSTA", "ARENA", "ROCA", "OLA", "MAREA",
        "TIMON", "ANCLA", "RED", "PESCA", "HORIZONTE",
    ],
    hangman: {
        word: "NAVEGACION",
        hint: "Arte y ciencia de guiar una embarcación de un punto a otro.",
    },
};