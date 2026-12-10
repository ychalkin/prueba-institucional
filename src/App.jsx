
import React, { useState, useEffect, useRef } from "react";
import "./App.css";
import { supabase } from "./supabaseClient";

import { defaultInstitutionConfig } from "./config/institutionConfig";
import {
  getInitialActivities,
  createBlankActivity,
  setActiveActivityById,
  updateActivityInList,
  deleteActivityById,
  normalizeActivity,
} from "./activities/activitiesIndex";

import InstitutionHeader from "./components/InstitutionHeader";
import StoryBlock from "./components/StoryBlock";
import QuestionCard from "./components/QuestionCard";
import WordSearchGame from "./components/WordSearchGame";
import HangmanGame from "./components/HangmanGame";
import ResultsTable from "./components/ResultsTable";

import { calculateGrade } from "./utils/gradingCalculator";

const STORAGE_KEYS = {
  INSTITUTION: "pi_institution_config_v1",
  ACTIVITIES: "pi_activities_list_v1",
  RESULTS: "pi_student_results_v1",
};

/**
 * Convierte un registro de `student_results` en Supabase al formato usado en la app.
 */
function mapDbResultToApp(row) {
  return {
    id: row.id,
    studentName: row.student_name || "",
    grade: row.grade || "",
    group: row.student_group || "",
    section: row.section || "",
    email: row.email || "",
    activityTitle: row.activity_title || "",
    correct: Number(row.correct ?? 0),
    incorrect: Number(row.incorrect ?? 0),
    score: Number(row.score ?? 0),
    submittedAt: row.submitted_at || "",
  };
}

/**
 * Convierte una fila de `exams` en una actividad normalizada.
 */
function rowToActivity(row) {
  return normalizeActivity({
    ...(row.data || {}),
    id: row.id,
    title: row.title ?? row.data?.title ?? "Examen",
    active: Boolean(row.active),
  });
}

/**
 * Componente raíz de la aplicación `prueba-institucional`.
 *
 * Reglas de sincronización:
 *  - El enlace de alumno (?vista=alumno) SOLO LEE de Supabase: nunca hace upsert ni delete.
 *  - Nada se escribe en la nube hasta que termine la carga inicial (cloudReady).
 *  - Los exámenes solo se borran de la nube con el botón "Eliminar".
 */
export default function App() {
  const urlParams =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : null;

  const isStudentOnlyLink = urlParams?.get("vista") === "alumno";
  const requestedExamId = urlParams?.get("examen")?.trim() || "";

  // Modo de operación: 'student' (Vista Alumno) o 'edit' (Edición Docente)
  const [mode, setMode] = useState("student");
  const [copiedExamId, setCopiedExamId] = useState("");

  // Estado de sincronización con la nube
  const [isCloudSyncing, setIsCloudSyncing] = useState(Boolean(supabase));
  const [cloudReady, setCloudReady] = useState(!supabase);
  const [cloudError, setCloudError] = useState("");
  const [saveStatus, setSaveStatus] = useState("");

  // Evita reenviar a Supabase lo que acaba de llegar desde la nube
  const skipNextConfigSync = useRef(false);
  const skipNextExamsSync = useRef(false);

  // Configuración institucional editable en Edición Docente (incluye color e imagen de fondo)
  const [institutionConfig, setInstitutionConfig] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.INSTITUTION);
    const parsed = saved ? JSON.parse(saved) : defaultInstitutionConfig;
    return {
      ...defaultInstitutionConfig,
      ...parsed,
      bgColor: parsed?.bgColor || "#0b1120",
      bgImage: parsed?.bgImage || "",
    };
  });

  // Lista de exámenes / actividades registradas (normalizadas para compatibilidad)
  const [activities, setActivities] = useState(() => {
    // El alumno solo usa lo que llega de la nube, nunca la lista de ejemplo
    if (isStudentOnlyLink) return [];

    const saved = localStorage.getItem(STORAGE_KEYS.ACTIVITIES);
    const parsed = saved ? JSON.parse(saved) : getInitialActivities();
    const list = Array.isArray(parsed)
      ? parsed.map(normalizeActivity)
      : getInitialActivities();
    return list.some((act) => act.active)
      ? list
      : list.map((act, idx) => ({ ...act, active: idx === 0 }));
  });

  // Resultados guardados de los alumnos (el alumno no carga resultados de otros)
  const [results, setResults] = useState(() => {
    if (isStudentOnlyLink) return [];
    const saved = localStorage.getItem(STORAGE_KEYS.RESULTS);
    return saved ? JSON.parse(saved) : [];
  });

  // Campos independientes de identificación del alumno
  const [studentData, setStudentData] = useState({
    name: "",
    grade: "",
    group: "",
    section: "",
    email: "",
  });

  // Respuestas seleccionadas por el alumno y estado de envío
  const [userAnswers, setUserAnswers] = useState({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [lastEvaluation, setLastEvaluation] = useState(null);

  // Estados de finalización de juegos opcionales dentro del intento actual
  const [wordSearchDone, setWordSearchDone] = useState(false);
  const [hangmanDone, setHangmanDone] = useState(false);

  // ---------------------------------------------------------------------
  // Carga inicial desde Supabase
  // ---------------------------------------------------------------------
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    const loadFromCloud = async () => {
      setIsCloudSyncing(true);
      let ok = false;
      try {
        // 1. Configuración institucional
        const { data: configRow } = await supabase
          .from("institution_config")
          .select("data")
          .eq("id", "default")
          .maybeSingle();

        if (!cancelled && configRow?.data) {
          skipNextConfigSync.current = !isStudentOnlyLink;
          setInstitutionConfig((prev) => ({
            ...defaultInstitutionConfig,
            ...prev,
            ...configRow.data,
            bgColor: configRow.data?.bgColor || prev?.bgColor || "#0b1120",
            bgImage: configRow.data?.bgImage ?? prev?.bgImage ?? "",
          }));
        }

        if (isStudentOnlyLink) {
          // ALUMNO: lee UN solo examen. No lee resultados. No escribe nada.
          let query = supabase.from("exams").select("id, title, active, data");
          query = requestedExamId
            ? query.eq("id", requestedExamId)
            : query.eq("active", true).limit(1);

          const { data: rows, error } = await query;
          if (error) throw error;

          if (!cancelled && Array.isArray(rows) && rows.length > 0) {
            setActivities([rowToActivity(rows[0])]);
          }
        } else {
          // DOCENTE: carga la lista completa
          const { data: examRows, error } = await supabase
            .from("exams")
            .select("id, title, active, data")
            .order("updated_at", { ascending: true });
          if (error) throw error;

          if (!cancelled && Array.isArray(examRows) && examRows.length > 0) {
            const cloudList = examRows.map(rowToActivity);
            const list = cloudList.some((a) => a.active)
              ? cloudList
              : cloudList.map((a, i) => ({ ...a, active: i === 0 }));
            skipNextExamsSync.current = true;
            setActivities(list);
          }

          const { data: resultRows } = await supabase
            .from("student_results")
            .select("*")
            .order("created_at", { ascending: false });

          if (!cancelled && Array.isArray(resultRows)) {
            setResults(resultRows.map(mapDbResultToApp));
          }
        }

        ok = true;
      } catch (err) {
        console.error("Error al sincronizar con Supabase:", err);
        if (!cancelled) setCloudError(err.message || "Error de conexión");
      } finally {
        if (!cancelled) {
          setIsCloudSyncing(false);
          if (ok) setCloudReady(true);
        }
      }
    };

    loadFromCloud();
    return () => {
      cancelled = true;
    };
  }, [requestedExamId, isStudentOnlyLink]);

  // ---------------------------------------------------------------------
  // Guarda configuración institucional (solo docente)
  // ---------------------------------------------------------------------
  useEffect(() => {
    if (isStudentOnlyLink) return; // el alumno nunca escribe

    localStorage.setItem(
      STORAGE_KEYS.INSTITUTION,
      JSON.stringify(institutionConfig)
    );

    if (!supabase || !cloudReady) return; // no escribir antes de terminar de cargar
    if (skipNextConfigSync.current) {
      skipNextConfigSync.current = false;
      return;
    }

    supabase
      .from("institution_config")
      .upsert({
        id: "default",
        data: institutionConfig,
        updated_at: new Date().toISOString(),
      })
      .then(({ error }) => {
        if (error) {
          console.error("Error guardando configuración en Supabase:", error);
        }
      });
  }, [institutionConfig, cloudReady]);

  // Aplica color e imagen de fondo estilo Google Forms al documento
  useEffect(() => {
    const bgColor = institutionConfig?.bgColor || "#0b1120";
    const bgImage = institutionConfig?.bgImage?.trim();

    document.body.style.backgroundColor = bgColor;
    if (bgImage) {
      document.body.style.backgroundImage = `linear-gradient(rgba(7, 12, 24, 0.58), rgba(7, 12, 24, 0.68)), url("${bgImage}")`;
      document.body.style.backgroundSize = "cover";
      document.body.style.backgroundPosition = "center center";
      document.body.style.backgroundAttachment = "fixed";
      document.body.style.backgroundRepeat = "no-repeat";
    } else {
      document.body.style.backgroundImage = "none";
    }
  }, [institutionConfig?.bgColor, institutionConfig?.bgImage]);

  // ---------------------------------------------------------------------
  // Guarda el banco de exámenes (solo docente). NUNCA borra en la nube.
  // ---------------------------------------------------------------------
  useEffect(() => {
    if (isStudentOnlyLink) return;

    localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(activities));

    if (!supabase || !cloudReady) return;
    if (skipNextExamsSync.current) {
      skipNextExamsSync.current = false;
      return;
    }

    setSaveStatus("Guardando...");
    const timer = setTimeout(async () => {
      const payload = activities.map((act) => ({
        id: act.id,
        title: act.title,
        active: Boolean(act.active),
        data: act,
        updated_at: new Date().toISOString(),
      }));

      if (payload.length === 0) {
        setSaveStatus("");
        return;
      }

      const { error } = await supabase
        .from("exams")
        .upsert(payload, { onConflict: "id" });

      if (error) {
        console.error("Error guardando exámenes en Supabase:", error);
        setSaveStatus("ERROR al guardar: " + error.message);
      } else {
        setSaveStatus("Guardado en la nube ✔");
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [activities, cloudReady]);

  // Guarda la tabla de resultados en localStorage (solo docente)
  useEffect(() => {
    if (isStudentOnlyLink) return;
    localStorage.setItem(STORAGE_KEYS.RESULTS, JSON.stringify(results));
  }, [results]);

  const isEditMode = !isStudentOnlyLink && mode === "edit";

  // Enlace de alumno con ?examen=ID: solo ese examen, sin respaldo a otro.
  // Resto de casos: examen del enlace (si existe), luego el activo, luego el primero.
  const activeActivity =
    isStudentOnlyLink && requestedExamId
      ? activities.find((act) => String(act.id) === requestedExamId) || null
      : (!isEditMode && requestedExamId
        ? activities.find((act) => String(act.id) === requestedExamId)
        : null) ||
      activities.find((act) => act.active) ||
      activities[0] ||
      null;

  // Reinicia estados del intento al cambiar el examen mostrado
  useEffect(() => {
    setWordSearchDone(false);
    setHangmanDone(false);
    setUserAnswers({});
    setIsSubmitted(false);
    setLastEvaluation(null);
  }, [activeActivity?.id]);

  /**
   * Construye la URL exclusiva de alumno para un examen específico.
   */
  const buildExamStudentUrl = (examId) => {
    if (typeof window === "undefined") {
      return `?vista=alumno&examen=${encodeURIComponent(examId)}`;
    }
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    return `${baseUrl}?vista=alumno&examen=${encodeURIComponent(examId)}`;
  };

  /**
   * Copia el enlace exclusivo de un examen al portapapeles.
   */
  const handleCopyExamLink = async (examId) => {
    const url = buildExamStudentUrl(examId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedExamId(examId);
      setTimeout(() => {
        setCopiedExamId((prev) => (prev === examId ? "" : prev));
      }, 2000);
    } catch {
      window.prompt("Copia este enlace del examen para los alumnos:", url);
    }
  };

  /**
   * Crea un examen nuevo conservando todos los exámenes existentes.
   */
  const handleCreateNewExam = () => {
    const baseBlank = normalizeActivity(createBlankActivity());
    const nextNumber = activities.length + 1;
    const newExam = {
      ...baseBlank,
      id: `exam-${Date.now()}`,
      title: `Examen ${nextNumber}`,
      active: false,
    };
    setActivities((prev) => [...prev, newExam]);
  };

  /**
   * Activa un examen de la lista para editarlo o aplicarlo a los alumnos.
   */
  const handleSelectExam = (examId) => {
    setActivities((prev) => setActiveActivityById(prev, examId));
  };

  /**
   * Elimina un examen de la lista y de la nube (único lugar donde se borra).
   */
  const handleDeleteExam = async (examId) => {
    if (!window.confirm("¿Eliminar este examen? No se puede deshacer.")) return;
    setActivities((prev) => deleteActivityById(prev, examId));
    if (supabase) {
      const { error } = await supabase.from("exams").delete().eq("id", examId);
      if (error) {
        console.error("Error eliminando examen en Supabase:", error);
        alert("No se pudo eliminar en la nube: " + error.message);
      }
    }
  };

  const handleStudentFieldChange = (field, value) => {
    setStudentData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSelectOption = (questionId, optionIndex) => {
    setUserAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleUpdateCurrentActivity = (updatedActivity) => {
    setActivities((prev) => updateActivityInList(prev, updatedActivity));
  };

  const handleToggleOptionalSection = (flagName) => {
    if (!activeActivity) return;
    const currentValue = activeActivity[flagName] !== false;
    handleUpdateCurrentActivity({
      ...activeActivity,
      [flagName]: !currentValue,
    });
  };

  /**
   * Convierte una imagen elegida por el docente a Data URL para usarla de fondo.
   */
  const handleBackgroundFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setInstitutionConfig((prev) => ({
        ...prev,
        bgImage: typeof reader.result === "string" ? reader.result : "",
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleAddQuestion = () => {
    if (!activeActivity) return;
    const newQuestion = {
      id: `q-${Date.now()}`,
      text: "Nueva pregunta de evaluación",
      options: ["Opción A", "Opción B", "Opción C", "Opción D"],
      correctIndex: 0,
      mediaType: "none",
      mediaUrl: "",
    };
    handleUpdateCurrentActivity({
      ...activeActivity,
      questions: [...(activeActivity.questions || []), newQuestion],
    });
  };

  const handleUpdateQuestion = (updatedQuestion) => {
    if (!activeActivity) return;
    const updatedQuestions = (activeActivity.questions || []).map((q) =>
      q.id === updatedQuestion.id ? updatedQuestion : q
    );
    handleUpdateCurrentActivity({
      ...activeActivity,
      questions: updatedQuestions,
    });
  };

  const handleDeleteQuestion = (questionId) => {
    if (!activeActivity) return;
    handleUpdateCurrentActivity({
      ...activeActivity,
      questions: (activeActivity.questions || []).filter(
        (q) => q.id !== questionId
      ),
    });
  };

  const questionList = activeActivity?.questions || [];

  const allQuestionsAnswered =
    questionList.length === 0 ||
    questionList.every((q) => userAnswers[q.id] !== undefined);

  const isAttemptReadyToSubmit =
    allQuestionsAnswered &&
    (activeActivity?.wordSearchEnabled === false || wordSearchDone) &&
    (activeActivity?.hangmanEnabled === false || hangmanDone);

  /**
   * Valida los datos del alumno, calcula la calificación
   * y guarda el registro localmente y en Supabase.
   */
  const handleSubmitExam = async (e) => {
    e.preventDefault();
    if (!activeActivity) return;

    if (
      !studentData.name.trim() ||
      !studentData.grade.trim() ||
      !studentData.group.trim() ||
      !studentData.section.trim() ||
      !studentData.email.trim()
    ) {
      alert(
        "Por favor completa los campos obligatorios: Nombre, Grado, Grupo, Sección y Correo electrónico."
      );
      return;
    }

    const gradeSummary = calculateGrade(questionList, userAnswers);
    const submittedAtLocal = new Date().toLocaleString();
    const recordId = `res-${Date.now()}`;

    const newRecord = {
      id: recordId,
      studentName: studentData.name.trim(),
      grade: studentData.grade.trim(),
      group: studentData.group.trim(),
      section: studentData.section.trim(),
      email: studentData.email.trim(),
      activityTitle: activeActivity.title,
      correct: gradeSummary.correct,
      incorrect: gradeSummary.incorrect,
      score: gradeSummary.score,
      submittedAt: submittedAtLocal,
    };

    setResults((prev) => [newRecord, ...prev]);
    setLastEvaluation(gradeSummary);
    setIsSubmitted(true);

    if (supabase) {
      const { error } = await supabase.from("student_results").insert([
        {
          id: recordId,
          student_name: newRecord.studentName,
          grade: newRecord.grade,
          student_group: newRecord.group,
          section: newRecord.section,
          email: newRecord.email,
          activity_title: newRecord.activityTitle,
          correct: newRecord.correct,
          incorrect: newRecord.incorrect,
          score: newRecord.score,
          submitted_at: new Date().toISOString(),
        },
      ]);

      if (error) {
        console.error("Error guardando resultado en Supabase:", error);
        alert(
          "Tu resultado NO se pudo enviar al docente. Avísale y no cierres esta página. Detalle: " +
          error.message
        );
      }
    }
  };

  /**
   * Limpia los resultados tanto en el estado/localStorage como en Supabase.
   */
  const handleClearResults = async () => {
    if (!window.confirm("¿Borrar TODOS los resultados? No se puede deshacer."))
      return;
    setResults([]);
    if (supabase) {
      const { error } = await supabase
        .from("student_results")
        .delete()
        .not("id", "is", null);

      if (error) {
        console.error("Error eliminando resultados en Supabase:", error);
      }
    }
  };

  return (
    <div className="app-container">
      {/* Selector entre Vista Alumno y Edición Docente (oculto en enlace de alumno) */}
      {!isStudentOnlyLink && (
        <nav className="mode-switcher-bar">
          <span className="mode-badge">
            Modo actual:{" "}
            <strong>{isEditMode ? "Edición Docente" : "Vista Alumno"}</strong>
            {supabase && isCloudSyncing ? " · Sincronizando..." : ""}
            {saveStatus ? ` · ${saveStatus}` : ""}
            {cloudError ? ` · SIN CONEXIÓN A LA NUBE: ${cloudError}` : ""}
          </span>
          <div className="mode-buttons">
            <button
              type="button"
              className={`mode-btn ${!isEditMode ? "mode-btn-active" : ""}`}
              onClick={() => setMode("student")}
            >
              Vista Alumno
            </button>
            <button
              type="button"
              className={`mode-btn ${isEditMode ? "mode-btn-active" : ""}`}
              onClick={() => setMode("edit")}
            >
              Edición Docente
            </button>
          </div>
        </nav>
      )}

      {/* Encabezado institucional con logo grande */}
      <InstitutionHeader
        config={institutionConfig}
        isEditMode={isEditMode}
        onUpdateConfig={setInstitutionConfig}
      />

      {/* Mensajes para el alumno mientras carga o si no existe el examen */}
      {isStudentOnlyLink && !activeActivity && (
        <section className="card-section">
          <p>
            {isCloudSyncing
              ? "Cargando examen..."
              : cloudError
                ? "No se pudo cargar el examen. Revisa tu conexión e inténtalo de nuevo."
                : "Examen no encontrado. Pide un enlace nuevo a tu docente."}
          </p>
        </section>
      )}

      {/* Gestor de exámenes y tema de fondo solo en Edición Docente */}
      {isEditMode && (
        <section className="card-section activity-manager-section">
          <div className="manager-header">
            <h2 className="section-heading">
              Gestor de Exámenes ({activities.length} guardados)
            </h2>
            <button
              type="button"
              className="btn-primary"
              onClick={handleCreateNewExam}
            >
              + Nuevo Examen
            </button>
          </div>

          <div className="activity-list">
            {activities.map((act) => {
              const examLink = buildExamStudentUrl(act.id);
              return (
                <div
                  key={act.id}
                  className={`activity-item ${act.active ? "activity-item-active" : ""
                    }`}
                >
                  <div className="activity-item-info">
                    <strong>{act.title}</strong>
                    {act.active && (
                      <span className="active-pill">Activo por defecto</span>
                    )}
                    <div className="exam-link-row">
                      <span className="field-label">Link alumno:</span>
                      <code className="exam-link-code">{examLink}</code>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => handleCopyExamLink(act.id)}
                      >
                        {copiedExamId === act.id ? "¡Copiado!" : "Copiar link"}
                      </button>
                    </div>
                  </div>
                  <div className="activity-item-actions">
                    {!act.active && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => handleSelectExam(act.id)}
                      >
                        Activar / Editar
                      </button>
                    )}
                    {activities.length > 1 && (
                      <button
                        type="button"
                        className="btn-danger"
                        onClick={() => handleDeleteExam(act.id)}
                      >
                        Eliminar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {activeActivity && (
            <div className="edit-stack">
              <label className="field-label">Título del examen activo:</label>
              <input
                type="text"
                className="dark-input"
                value={activeActivity.title}
                onChange={(e) =>
                  handleUpdateCurrentActivity({
                    ...activeActivity,
                    title: e.target.value,
                  })
                }
              />

              <div className="optional-sections-box">
                <span className="field-label">
                  Secciones opcionales para esta actividad:
                </span>
                <div className="optional-sections-checks">
                  <label className="optional-check-label">
                    <input
                      type="checkbox"
                      checked={activeActivity.storyEnabled !== false}
                      onChange={() => handleToggleOptionalSection("storyEnabled")}
                    />
                    <span>Lectura Comprensiva</span>
                  </label>

                  <label className="optional-check-label">
                    <input
                      type="checkbox"
                      checked={activeActivity.wordSearchEnabled !== false}
                      onChange={() =>
                        handleToggleOptionalSection("wordSearchEnabled")
                      }
                    />
                    <span>Sopa de Letras</span>
                  </label>

                  <label className="optional-check-label">
                    <input
                      type="checkbox"
                      checked={activeActivity.hangmanEnabled !== false}
                      onChange={() =>
                        handleToggleOptionalSection("hangmanEnabled")
                      }
                    />
                    <span>Juego del Ahorcado</span>
                  </label>
                </div>
              </div>

              {/* Estilo de fondo de la página (color e imagen estilo Google Forms) */}
              <div className="optional-sections-box">
                <span className="field-label">
                  Fondo de la página (color e imagen):
                </span>
                <div className="edit-stack">
                  <label className="field-label" htmlFor="page-bg-color">
                    Color de fondo:
                  </label>
                  <input
                    id="page-bg-color"
                    type="color"
                    value={institutionConfig.bgColor || "#0b1120"}
                    onChange={(e) =>
                      setInstitutionConfig((prev) => ({
                        ...prev,
                        bgColor: e.target.value,
                      }))
                    }
                  />

                  <label className="field-label" htmlFor="page-bg-file">
                    Subir imagen de fondo desde tu dispositivo:
                  </label>
                  <input
                    id="page-bg-file"
                    type="file"
                    accept="image/*"
                    onChange={handleBackgroundFileChange}
                  />

                  <label className="field-label" htmlFor="page-bg-url">
                    O pega el enlace (URL) de una imagen de fondo:
                  </label>
                  <input
                    id="page-bg-url"
                    type="text"
                    className="dark-input"
                    value={
                      institutionConfig.bgImage?.startsWith("data:")
                        ? ""
                        : institutionConfig.bgImage || ""
                    }
                    onChange={(e) =>
                      setInstitutionConfig((prev) => ({
                        ...prev,
                        bgImage: e.target.value,
                      }))
                    }
                    placeholder="https://ejemplo.com/fondo.jpg"
                  />

                  {institutionConfig.bgImage && (
                    <div>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          setInstitutionConfig((prev) => ({
                            ...prev,
                            bgImage: "",
                          }))
                        }
                      >
                        Quitar imagen de fondo
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Cuerpo principal del examen mostrado */}
      {activeActivity && (
        <main className="main-content">
          {/* Campos independientes del alumno */}
          {!isEditMode && (
            <section className="card-section student-info-section">
              <h2 className="section-heading">Datos del Estudiante</h2>

              <div className="student-fields-stack">
                <div className="student-row-full">
                  <label className="field-label" htmlFor="student-name">
                    Nombre:
                  </label>
                  <input
                    id="student-name"
                    type="text"
                    className="student-white-input"
                    value={studentData.name}
                    disabled={isSubmitted}
                    onChange={(e) =>
                      handleStudentFieldChange("name", e.target.value)
                    }
                    placeholder="Nombre completo del alumno"
                  />
                </div>

                <div className="student-row-triple">
                  <div className="student-field-group">
                    <label className="field-label" htmlFor="student-grade">
                      Grado:
                    </label>
                    <input
                      id="student-grade"
                      type="text"
                      className="student-white-input"
                      value={studentData.grade}
                      disabled={isSubmitted}
                      onChange={(e) =>
                        handleStudentFieldChange("grade", e.target.value)
                      }
                      placeholder="Grado"
                    />
                  </div>

                  <div className="student-field-group">
                    <label className="field-label" htmlFor="student-group">
                      Grupo:
                    </label>
                    <input
                      id="student-group"
                      type="text"
                      className="student-white-input"
                      value={studentData.group}
                      disabled={isSubmitted}
                      onChange={(e) =>
                        handleStudentFieldChange("group", e.target.value)
                      }
                      placeholder="Grupo"
                    />
                  </div>

                  <div className="student-field-group">
                    <label className="field-label" htmlFor="student-section">
                      Sección:
                    </label>
                    <input
                      id="student-section"
                      type="text"
                      className="student-white-input"
                      value={studentData.section}
                      disabled={isSubmitted}
                      onChange={(e) =>
                        handleStudentFieldChange("section", e.target.value)
                      }
                      placeholder="Sección"
                    />
                  </div>
                </div>

                <div className="student-row-full">
                  <label className="field-label" htmlFor="student-email">
                    Correo electrónico:
                  </label>
                  <input
                    id="student-email"
                    type="email"
                    className="student-white-input"
                    value={studentData.email}
                    disabled={isSubmitted}
                    onChange={(e) =>
                      handleStudentFieldChange("email", e.target.value)
                    }
                    placeholder="correo@ejemplo.com"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Lectura con fotografía o video (opcional) */}
          {activeActivity.storyEnabled !== false && (
            <StoryBlock
              story={activeActivity.story}
              isEditMode={isEditMode}
              onUpdateStory={(updatedStory) =>
                handleUpdateCurrentActivity({
                  ...activeActivity,
                  story: updatedStory,
                })
              }
            />
          )}

          {/* Preguntas numeradas (el alumno no ve el bloque si no hay preguntas) */}
          {(isEditMode || questionList.length > 0) && (
            <section className="card-section questions-section">
              <div className="questions-header">
                <h2 className="section-heading">Cuestionario</h2>
                {isEditMode && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={handleAddQuestion}
                  >
                    + Agregar Pregunta
                  </button>
                )}
              </div>

              <div className="questions-list">
                {questionList.map((q, idx) => (
                  <QuestionCard
                    key={q.id}
                    question={q}
                    index={idx}
                    selectedOption={userAnswers[q.id]}
                    isEditMode={isEditMode}
                    isSubmitted={isSubmitted}
                    onSelectOption={handleSelectOption}
                    onUpdateQuestion={handleUpdateQuestion}
                    onDeleteQuestion={handleDeleteQuestion}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Sopa de letras (opcional) */}
          {activeActivity.wordSearchEnabled !== false && (
            <WordSearchGame
              words={activeActivity.wordSearchWords}
              isEditMode={isEditMode}
              onFinishChange={setWordSearchDone}
              onUpdateWords={(updatedWords) =>
                handleUpdateCurrentActivity({
                  ...activeActivity,
                  wordSearchWords: updatedWords,
                })
              }
            />
          )}

          {/* Juego del Ahorcado (opcional) */}
          {activeActivity.hangmanEnabled !== false && (
            <HangmanGame
              hangmanData={activeActivity.hangman}
              isEditMode={isEditMode}
              onCompleteGame={setHangmanDone}
              onUpdateHangman={(updatedHangman) =>
                handleUpdateCurrentActivity({
                  ...activeActivity,
                  hangman: updatedHangman,
                })
              }
            />
          )}

          {/* Envío y calificación en Vista Alumno (solo al finalizar el intento) */}
          {!isEditMode && !isSubmitted && isAttemptReadyToSubmit && (
            <section className="card-section submit-section">
              <button
                type="button"
                className="btn-submit-exam"
                onClick={handleSubmitExam}
              >
                Enviar Respuestas
              </button>
            </section>
          )}

          {!isEditMode && isSubmitted && (
            <section className="card-section submit-section">
              <div className="submission-feedback">
                <h3>¡Evaluación enviada!</h3>
                {lastEvaluation && (
                  <p className="grade-summary-text">
                    Buenas: <strong>{lastEvaluation.correct}</strong> | Malas:{" "}
                    <strong>{lastEvaluation.incorrect}</strong> | Calificación:{" "}
                    <strong>{lastEvaluation.score} / 10</strong>
                  </p>
                )}
              </div>
            </section>
          )}
        </main>
      )}

      {/* Tabla de resultados y exportación a Excel en Edición Docente */}
      {isEditMode && (
        <ResultsTable
          results={results}
          institutionName={institutionConfig.name}
          onClearResults={handleClearResults}
        />
      )}
    </div>
  );
}