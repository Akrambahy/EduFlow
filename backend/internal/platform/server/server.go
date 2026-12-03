package server

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"github.com/Akrambahy/EduFlow/backend/internal/assessment"
	"github.com/Akrambahy/EduFlow/backend/internal/attendance"
	"github.com/Akrambahy/EduFlow/backend/internal/certificates"
	"github.com/Akrambahy/EduFlow/backend/internal/communication"
	"github.com/Akrambahy/EduFlow/backend/internal/dashboard"
	"github.com/Akrambahy/EduFlow/backend/internal/identity"
	"github.com/Akrambahy/EduFlow/backend/internal/learning"
	"github.com/Akrambahy/EduFlow/backend/internal/performance"
	"github.com/Akrambahy/EduFlow/backend/internal/platform/config"
	"github.com/Akrambahy/EduFlow/backend/internal/platform/files"
	"github.com/Akrambahy/EduFlow/backend/internal/platform/httpx"
	"github.com/Akrambahy/EduFlow/backend/internal/platform/storage"
	"github.com/Akrambahy/EduFlow/backend/internal/projects"
	"github.com/Akrambahy/EduFlow/backend/internal/sessions"
	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Options struct {
	LoginLimit   gin.HandlerFunc
	RefreshLimit gin.HandlerFunc
	Storage      storage.Storage
	GitHub       projects.GitHubClient
	VerifyLimit  gin.HandlerFunc
}

func New(cfg *config.Config, db *pgxpool.Pool) *gin.Engine {
	return NewWithOptions(cfg, db, Options{
		LoginLimit:   httpx.NewRateLimiter(time.Second, 20).Middleware(),
		RefreshLimit: httpx.NewRateLimiter(500*time.Millisecond, 30).Middleware(),
	})
}

func NewWithOptions(cfg *config.Config, db *pgxpool.Pool, opts Options) *gin.Engine {
	if cfg.Env == "production" {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.New()
	if len(cfg.TrustedProxies) > 0 {
		_ = r.SetTrustedProxies(cfg.TrustedProxies)
	} else {
		_ = r.SetTrustedProxies(nil)
	}
	r.Use(httpx.RequestID())
	if gin.Mode() != gin.TestMode {
		r.Use(httpx.Logger())
	}
	r.Use(gin.CustomRecovery(func(c *gin.Context, rec any) {
		httpx.Internal(c, fmt.Errorf("panic: %v", rec))
	}))
	r.Use(cors.New(cors.Config{
		AllowOrigins:     cfg.AllowedOrigins,
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Authorization", "Content-Type", "X-Request-ID"},
		ExposeHeaders:    []string{"X-Total-Count", "X-Unread-Count", "X-Request-ID"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	r.NoRoute(func(c *gin.Context) {
		httpx.Error(c, http.StatusNotFound, "not_found", "Resource not found", nil)
	})

	api := r.Group("/api/v1")
	api.GET("/health", health(db))

	if db != nil {
		identitySvc := identity.NewService(
			identity.NewRepository(db),
			identity.NewTokenIssuer(cfg.JWTSecret, cfg.AccessTokenTTL),
			cfg.RefreshTokenTTL,
		)
		identity.NewHandler(identitySvc, identity.HandlerOptions{
			RefreshTTL:   cfg.RefreshTokenTTL,
			CookieSecure: cfg.CookieSecure,
			LoginLimit:   opts.LoginLimit,
			RefreshLimit: opts.RefreshLimit,
		}).Register(api)
		learningSvc := learning.NewService(learning.NewRepository(db))
		identitySvc.SetProfileExtender(learningSvc)
		identitySvc.SetUserScoper(learningSvc)
		identity.NewUsersHandler(identitySvc, db).Register(api)
		learning.NewHandler(learningSvc).Register(api, identitySvc.RequireAuth())

		store := opts.Storage
		if store == nil {
			local, err := storage.NewLocal(cfg.StorageDir)
			if err != nil {
				panic(err)
			}
			store = local
		}
		sessionsSvc := sessions.NewService(sessions.NewRepository(db), learningSvc, cfg.Timezone)
		filesSvc := files.NewService(db, store, cfg.MaxUploadBytes)
		filesSvc.AddAccessRule(func(ctx context.Context, r files.Requester, fileID string) (bool, error) {
			return sessionsSvc.FileVisible(ctx, learning.Viewer{UserID: r.UserID, Roles: r.Roles, IsAdmin: r.IsAdmin}, fileID)
		})
		files.NewHandler(filesSvc, requester).Register(api, identitySvc.RequireAuth())
		sessions.NewHandler(sessionsSvc).Register(api, identitySvc.RequireAuth())
		attendanceSvc := attendance.NewService(attendance.NewRepository(db), learningSvc, attendance.Config{TokenTTL: cfg.AttendanceTokenTTL, GraceMinutes: cfg.AttendanceGraceMinutes})
		attendance.NewHandler(attendanceSvc).Register(api, identitySvc.RequireAuth())
		assessmentSvc := assessment.NewService(db, learningSvc, cfg.Timezone)
		filesSvc.AddAccessRule(func(ctx context.Context, r files.Requester, fileID string) (bool, error) {
			return assessmentSvc.SubmissionFileVisible(ctx, learning.Viewer{UserID: r.UserID, Roles: r.Roles, IsAdmin: r.IsAdmin}, fileID)
		})
		assessment.NewHandler(assessmentSvc).Register(api, identitySvc.RequireAuth())
		performanceSvc := performance.NewService(db, learningSvc)
		performanceSvc.SetProjectSource(projects.GradeItems)
		performance.NewHandler(performanceSvc).Register(api, identitySvc.RequireAuth())
		gh := opts.GitHub
		if gh == nil {
			gh = projects.NewHTTPGitHub(cfg.GitHubToken)
		}
		projectsSvc := projects.NewService(db, learningSvc, gh, cfg.Timezone)
		filesSvc.AddAccessRule(func(ctx context.Context, r files.Requester, fileID string) (bool, error) {
			return projectsSvc.FileVisible(ctx, learning.Viewer{UserID: r.UserID, Roles: r.Roles, IsAdmin: r.IsAdmin}, fileID)
		})
		projects.NewHandler(projectsSvc).Register(api, identitySvc.RequireAuth())
		communication.NewHandler(communication.NewService(db, learningSvc)).Register(api, identitySvc.RequireAuth())
		dashboard.Register(api, identitySvc.RequireAuth(), dashboard.NewService(db, performanceSvc, cfg.Timezone))
		verifyLimit := opts.VerifyLimit
		if verifyLimit == nil {
			verifyLimit = httpx.NewRateLimiter(200*time.Millisecond, 60).Middleware()
		}
		certificates.NewHandler(certificates.NewService(db, learningSvc, performanceSvc, cfg.Timezone)).Register(api, identitySvc.RequireAuth(), verifyLimit)
	}

	return r
}

func health(db *pgxpool.Pool) gin.HandlerFunc {
	return func(c *gin.Context) {
		if db == nil {
			httpx.Error(c, http.StatusServiceUnavailable, "database_unavailable", "Database is not reachable", nil)
			return
		}
		ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
		defer cancel()

		if err := db.Ping(ctx); err != nil {
			httpx.Error(c, http.StatusServiceUnavailable, "database_unavailable", "Database is not reachable", nil)
			return
		}

		httpx.Data(c, http.StatusOK, gin.H{"status": "ok", "database": "up"})
	}
}

func requester(c *gin.Context) files.Requester {
	p := identity.CurrentPrincipal(c)
	roles := p.Roles
	if roles == nil {
		roles = []string{}
	}
	return files.Requester{UserID: p.UserID, Roles: roles, IsAdmin: p.IsAdmin()}
}
