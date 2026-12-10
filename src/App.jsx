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
 * Componente raíz de la aplicación `prueba-institucional`.
 * Administra la alternancia estricta entre Vista Alumno y Edición Docente,
 * la sincronización con Supabase (con respaldo en localStorage) y la calificación.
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
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);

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
    const saved = localStorage.getItem(STORAGE_KEYS.ACTIVITIES);
    const parsed = saved ? JSON.parse(saved) : getInitialActivities();
    const list = Array.isArray(parsed)
      ? parsed.map(normalizeActivity)
      : getInitialActivities();
    return list.some((act) => act.active)
      ? list
      : list.map((act, idx) => ({ ...act, active: idx === 0 }));
  });

  // Resultados guardados de los alumnos
  const [results, setResults] = useState(() => {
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

  // Carga inicial desde Supabase (configuración, exámenes y resultados)
  useEffect(() => {
    if (!supabase) return;

    let cancelled = false;

    const loadFromCloud = async () => {
      setIsCloudSyncing(true);
      try {
        // 1. Configuración institucional
        const { data: configRow } = await supabase
          .from("institution_config")
          .select("data")
          .eq("id", "default")
          .maybeSingle();

        if (!cancelled && configRow?.data) {
          skipNextConfigSync.current = true;
          setInstitutionConfig((prev) => ({
            ...defaultInstitutionConfig,
            ...prev,
            ...configRow.data,
            bgColor: configRow.data?.bgColor || prev?.bgColor || "#0b1120",
            bgImage: configRow.data?.bgImage ?? prev?.bgImage ?? "",
          }));
        }

        // 2. Exámenes guardados en la nube
        const { data: examRows } = await supabase
          .from("exams")
          .select("id, title, active, data")
          .order("updated_at", { ascending: true });

        if (!cancelled && Array.isArray(examRows) && examRows.length > 0) {
          const cloudList = examRows.map((row) =>
            normalizeActivity({
              ...(row.data || {}),
              id: row.id,
              title: row.title ?? row.data?.title ?? "Examen",
              active: Boolean(row.active),
            })
          );

          const normalizedCloudList = cloudList.some((act) => act.active)
            ? cloudList
            : cloudList.map((act, idx) => ({ ...act, active: idx === 0 }));

          skipNextExamsSync.current = true;
          setActivities(normalizedCloudList);
        } else if (!cancelled && requestedExamId) {
          // Consulta puntual si se abrió un enlace con ?examen=ID
          const { data: singleExam } = await supabase
            .from("exams")
            .select("id, title, active, data")
            .eq("id", requestedExamId)
            .maybeSingle();

          if (!cancelled && singleExam) {
            const singleNorm = normalizeActivity({
              ...(singleExam.data || {}),
              id: singleExam.id,
              title: singleExam.title ?? singleExam.data?.title ?? "Examen",
              active: Boolean(singleExam.active),
            });
            skipNextExamsSync.current = true;
            setActivities((prev) => {
              const exists = prev.some((item) => String(item.id) === String(singleNorm.id));
              return exists
                ? prev.map((item) => (String(item.id) === String(singleNorm.id) ? singleNorm : item))
                : [...prev, singleNorm];
            });
          }
        }

        // 3. Resultados de los alumnos
        const { data: resultRows } = await supabase
          .from("student_results")
          .select("*")
          .order("created_at", { ascending: false });

        if (!cancelled && Array.isArray(resultRows)) {
          setResults(resultRows.map(mapDbResultToApp));
        }
      } catch (err) {
        console.error("Error al sincronizar con Supabase:", err);
      } finally {
        if (!cancelled) {
          setIsCloudSyncing(false);
        }
      }
    };

    loadFromCloud();

    return () => {
      cancelled = true;
    };
  }, [requestedExamId]);

  // Guarda cambios de configuración institucional en localStorage y Supabase
  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEYS.INSTITUTION,
      JSON.stringify(institutionConfig)
    );

    if (!supabase) return;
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
  }, [institutionConfig]);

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

  // Guarda cambios del banco de exámenes en localStorage y sincroniza con Supabase
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(activities));

    if (!supabase) return;
    if (skipNextExamsSync.current) {
      skipNextExamsSync.current = false;
      return;
    }

    const syncExams = async () => {
      try {
        const payload = activities.map((act) => ({
          id: act.id,
          title: act.title,
          active: Boolean(act.active),
          data: act,
          updated_at: new Date().toISOString(),
        }));

        if (payload.length > 0) {
          const { error: upsertError } = await supabase
            .from("exams")
            .upsert(payload, { onConflict: "id" });

          if (upsertError) {
            console.error("Error guardando exámenes en Supabase:", upsertError);
          }
        }

        // Elimina de Supabase los exámenes que el docente haya borrado de la lista
        const { data: existingRows } = await supabase.from("exams").select("id");
        if (Array.isArray(existingRows)) {
          const currentIds = new Set(activities.map((a) => String(a.id)));
          const idsToDelete = existingRows
            .map((r) => String(r.id))
            .filter((id) => !currentIds.has(id));

          if (idsToDelete.length > 0) {
            await supabase.from("exams").delete().in("id", idsToDelete);
          }
        }
      } catch (err) {
        console.error("Error sincronizando exámenes:", err);
      }
    };

    syncExams();
  }, [activities]);

  // Guarda la tabla de resultados en localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.RESULTS, JSON.stringify(results));
  }, [results]);

  const isEditMode = !isStudentOnlyLink && mode === "edit";

  // Si viene `?examen=ID` en la URL, prioriza ese examen; si no, toma el examen marcado como activo
  const activeActivity =
    (!isEditMode && requestedExamId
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
   * Crea un examen nuevo conservando todos los exámenes existentes
   * y lo deja listo para editar o activar.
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
   * Activa un examen de la lista para editarlo o aplicarlo a los alumnos,
   * sin modificar ni borrar los demás exámenes.
   */
  const handleSelectExam = (examId) => {
    setActivities((prev) => setActiveActivityById(prev, examId));
  };

  /**
   * Actualiza un campo del alumno (`name`, `grade`, `group`, `section` o `email`).
   */
  const handleStudentFieldChange = (field, value) => {
    setStudentData((prev) => ({ ...prev, [field]: value }));
  };

  /**
   * Registra la opción elegida por el alumno para una pregunta.
   */
  const handleSelectOption = (questionId, optionIndex) => {
    setUserAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  /**
   * Actualiza la actividad activa en el estado global de actividades.
   */
  const handleUpdateCurrentActivity = (updatedActivity) => {
    setActivities((prev) => updateActivityInList(prev, updatedActivity));
  };

  /**
   * Alterna una bandera de sección opcional (`storyEnabled`, `wordSearchEnabled`, `hangmanEnabled`).
   */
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

  /**
   * Agrega una nueva pregunta de 4 opciones a la actividad activa.
   */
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
      questions: [...activeActivity.questions, newQuestion],
    });
  };

  /**
   * Modifica una pregunta existente dentro de la actividad activa.
   */
  const handleUpdateQuestion = (updatedQuestion) => {
    if (!activeActivity) return;
    const updatedQuestions = activeActivity.questions.map((q) =>
      q.id === updatedQuestion.id ? updatedQuestion : q
    );
    handleUpdateCurrentActivity({
      ...activeActivity,
      questions: updatedQuestions,
    });
  };

  /**
   * Elimina una pregunta por su ID de la actividad activa.
   */
  const handleDeleteQuestion = (questionId) => {
    if (!activeActivity) return;
    handleUpdateCurrentActivity({
      ...activeActivity,
      questions: activeActivity.questions.filter((q) => q.id !== questionId),
    });
  };

  const allQuestionsAnswered =
    !activeActivity?.questions?.length ||
    activeActivity.questions.every((q) => userAnswers[q.id] !== undefined);

  const isAttemptReadyToSubmit =
    allQuestionsAnswered &&
    (activeActivity?.wordSearchEnabled === false || wordSearchDone) &&
    (activeActivity?.hangmanEnabled === false || hangmanDone);

  /**
   * Valida los datos del alumno, calcula buenas, malas y calificación,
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

    const gradeSummary = calculateGrade(activeActivity.questions, userAnswers);
    const submittedAt = new Date().toLocaleString();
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
      submittedAt,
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
          submitted_at: submittedAt,
        },
      ]);

      if (error) {
        console.error("Error guardando resultado en Supabase:", error);
      }
    }
  };

  /**
   * Limpia los resultados tanto en el estado/localStorage como en Supabase.
   */
  const handleClearResults = async () => {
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
      {/* Selector entre Vista Alumno y Edición Docente (oculto en enlace exclusivo de alumno) */}
      {!isStudentOnlyLink && (
        <nav className="mode-switcher-bar">
          <span className="mode-badge">
            Modo actual:{" "}
            <strong>
              {isEditMode ? "Edición Docente" : "Vista Alumno"}
            </strong>
            {supabase && isCloudSyncing ? " · Sincronizando..." : ""}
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
                        onClick={() =>
                          setActivities((prev) =>
                            deleteActivityById(prev, act.id)
                          )
                        }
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
              <label className="field-label">
                Título del examen activo:
              </label>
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
                      onChange={() =>
                        handleToggleOptionalSection("storyEnabled")
                      }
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

          {/* Preguntas numeradas */}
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
              {activeActivity.questions.map((q, idx) => (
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