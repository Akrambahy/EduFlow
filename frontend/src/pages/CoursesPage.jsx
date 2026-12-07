import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Play, Search } from "lucide-react";
import { useAuth } from "../hooks/useAuth.jsx";
import { getCourseCatalog } from "../services/courseService.js";
import { ROLES } from "../utils/constants.js";
import {
  CourseGlyph,
  EmptyState,
  PageIntro,
} from "../components/common/index.js";

export default function CoursesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [catalogResult, setCatalogResult] = useState({ key: null });
  const [retryCount, setRetryCount] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All courses");

  const requestKey = retryCount;

  useEffect(() => {
    let cancelled = false;

    getCourseCatalog()
      .then((data) => {
        if (!cancelled) setCatalogResult({ key: requestKey, data });
      })
      .catch((err) => {
        if (!cancelled) setCatalogResult({ key: requestKey, error: err.message });
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const loading = catalogResult.key !== requestKey;
  const error = loading ? "" : catalogResult.error;
  const catalog = loading ? null : catalogResult.data;
  const enrollments = catalog?.enrollments || [];
  const courses = (catalog?.courses || []).filter(
    (course) =>
      user.role !== ROLES.STUDENT || user.enrolledCourses?.includes(course.id),
  );

  const visible = courses.filter((course) => {
    const matchesQuery = `${course.title} ${course.category}`
      .toLowerCase()
      .includes(query.toLowerCase());
    const enrollment = enrollments.find((e) => e.courseId === course.id);
    const progress = enrollment?.progress || 0;

    if (!matchesQuery) return false;
    if (filter === "In progress") return progress > 0 && progress < 100;
    if (filter === "Not started") return progress === 0;
    if (filter === "Completed") return progress === 100;
    return true;
  });

  if (loading) {
    return <p role="status">Loading courses…</p>;
  }

  if (error) {
    return (
      <EmptyState
        title="Courses could not be loaded"
        text={error}
        action={
          <button
            type="button"
            className="button button-outline button-sm"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Retry
          </button>
        }
      />
    );
  }

  return (
    <>
      <PageIntro
        kicker="CURRICULUM & MODULES"
        title="Courses"
        subtitle="Filter by progress or resume your active module."
      />
      <div className="toolbar">
        <div className="filter-tabs" role="tablist" aria-label="Filter by progress">
          {["All courses", "In progress", "Not started", "Completed"].map(
            (name) => (
              <button
                type="button"
                className={filter === name ? "filter-tab active" : "filter-tab"}
                key={name}
                onClick={() => setFilter(name)}
              >
                {name}
              </button>
            ),
          )}
        </div>
        <label className="inline-search">
          <Search size={15} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by title or track…"
          />
        </label>
      </div>
      {visible.length ? (
        <div className="catalog-grid">
          {visible.map((course, index) => {
            const progress =
              enrollments.find((e) => e.courseId === course.id)?.progress || 0;
            return (
              <motion.article
                className="catalog-card"
                key={course.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
              >
                <NavLink
                  to={`/courses/${course.id}`}
                  className={`catalog-art art-${course.color}`}
                >
                  <span className="art-overline">{course.category}</span>
                  <CourseGlyph category={course.category} large />
                  <span className="art-course-index">
                    {course.totalModules} MODULES
                  </span>
                </NavLink>
                <div className="catalog-body">
                  <div className="catalog-meta">
                    <span>{course.totalLessons} lessons</span>
                    <span>{course.duration}</span>
                  </div>
                  <h3>
                    <NavLink to={`/courses/${course.id}`}>
                      {course.title}
                    </NavLink>
                  </h3>
                  <p>{course.description}</p>
                  <div className="catalog-progress">
                    <div className="progress-line">
                      <span>
                        <i style={{ width: `${progress}%` }} />
                      </span>
                      <small>{progress}%</small>
                    </div>
                  </div>
                  <div className="catalog-continue">
                    <NavLink to={`/courses/${course.id}`}>
                      Syllabus overview
                    </NavLink>
                    <button
                      type="button"
                      className="button button-dark button-sm"
                      onClick={() => navigate(`/courses/${course.id}?resume=1`)}
                    >
                      <Play size={13} />
                      {progress > 0 ? "Resume lesson" : "Start course"}
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No courses match that filter"
          text="Reset your progress filter or search query to view all enrolled courses."
          action={
            <button
              type="button"
              className="button button-outline button-sm"
              onClick={() => {
                setFilter("All courses");
                setQuery("");
              }}
            >
              Reset filters
            </button>
          }
        />
      )}
    </>
  );
}
