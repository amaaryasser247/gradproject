import { useState } from "react"
import axios from "axios"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Mail, Lock, Eye, EyeOff } from "lucide-react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { getApiErrorMessage } from "@/services/api"
import { loginUser } from "@/services/authService"
import { getRoleHomePath } from "@/auth/AuthContext"
import { useAuth } from "@/auth/useAuth"
import { prefetchForRole } from "@/queries/prefetch"
import {
  loginSchema,
  type LoginInput,
  type LoginValues,
} from "@/schemas/auth.schema"

interface LocationState {
  from?: { pathname?: string; search?: string; hash?: string }
}

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()
  const [submitError, setSubmitError] = useState("")
  const [showPassword, setShowPassword] = useState(false)

  const fromState = (location.state as LocationState | null)?.from
  const fromPath = fromState?.pathname
    ? `${fromState.pathname}${fromState.search ?? ""}${fromState.hash ?? ""}`
    : null

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput, unknown, LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  })

  const onSubmit = async (values: LoginValues) => {
    setSubmitError("")
    try {
      const { data } = await loginUser(values)
      const user = login({
        token: data.token,
        role: data.role,
        fullName: data.fullName,
        email: data.email ?? values.email,
      })
      prefetchForRole(user?.role)
      const target =
        fromPath && fromPath !== "/login" && fromPath !== "/signup"
          ? fromPath
          : getRoleHomePath(user?.role)
      navigate(target, { replace: true })
    } catch (error: unknown) {
      // Backend returns an empty 500 for wrong email/password
      if (
        axios.isAxiosError(error) &&
        (error.response?.status === 500 || error.response?.status === 400)
      ) {
        setSubmitError("Incorrect email or password.")
      } else {
        setSubmitError(
          getApiErrorMessage(error, "Unable to sign in. Please check your credentials.")
        )
      }
    }
  }

  return (
    <div className="min-h-screen flex bg-background">
      <div
        className="hidden lg:flex w-1/2 relative text-white"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?q=80&w=1600')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(135deg, rgba(199,111,86,0.85), rgba(94,107,95,0.85))",
          }}
        />

        <div className="relative z-20 p-12 flex flex-col justify-between w-full">
          <Link to="/" className="flex items-center gap-3 cursor-pointer">
            <div className="w-10 h-10 rounded-full bg-card/20 flex items-center justify-center">
              ✦
            </div>
            <h1 className="text-xl font-semibold">CASA MOOD</h1>
          </Link>

          <div>
            <h2 className="text-4xl font-bold">Welcome Back to CASA MOOD</h2>
            <p className="mt-6 text-lg text-white/90 max-w-md">
              Continue transforming interior designs into real market costs
              with AI-powered precision
            </p>
          </div>

          <p className="text-sm text-white/80">
            Trusted by 500+ interior designers across Egypt
          </p>
        </div>
      </div>

      <div className="flex w-full lg:w-1/2 items-center justify-center px-8 py-12">
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="w-full max-w-md"
        >
          <h2 className="text-3xl font-bold text-foreground">Sign In</h2>

          <p className="mt-2 text-muted-foreground">
            Enter your credentials to access your account
          </p>

          <div className="mt-8">
            <label htmlFor="login-email" className="text-sm font-medium">
              Email Address
            </label>

            <div
              className={`mt-2 flex items-center bg-card border rounded-xl px-4 py-3 shadow-xs transition-all focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 ${
                errors.email ? "border-red-400 ring-1 ring-red-400" : "border-border"
              }`}
            >
              <Mail size={18} className="text-muted-foreground mr-3" />
              <input
                id="login-email"
                type="email"
                placeholder="designer@example.com"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "login-email-error" : undefined}
                {...register("email")}
                className="outline-none w-full bg-transparent"
              />
            </div>
            {errors.email && (
              <p id="login-email-error" className="text-red-500 text-xs mt-1.5">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="mt-6">
            <label htmlFor="login-password" className="text-sm font-medium">
              Password
            </label>

            <div
              className={`mt-2 flex items-center bg-card border rounded-xl px-4 py-3 shadow-xs transition-all focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 ${
                errors.password ? "border-red-400 ring-1 ring-red-400" : "border-border"
              }`}
            >
              <Lock size={18} className="text-muted-foreground mr-3 shrink-0" />
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                aria-invalid={!!errors.password}
                aria-describedby={
                  errors.password ? "login-password-error" : undefined
                }
                {...register("password")}
                className="outline-none w-full bg-transparent"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="ml-2 p-1 text-muted-foreground hover:text-foreground transition"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {errors.password && (
              <p id="login-password-error" className="text-red-500 text-xs mt-1.5">
                {errors.password.message}
              </p>
            )}
          </div>

          {submitError && (
            <p className="mt-4 text-sm text-red-500">{submitError}</p>
          )}

          <div className="flex items-center justify-between mt-6 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" />
              Remember me
            </label>

            <span
              className="text-gray-400 cursor-not-allowed"
              title="Not implemented"
            >
              Forgot password?
            </span>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-8 py-4 rounded-full text-white font-semibold text-lg shadow-lg hover:scale-[1.02] transition disabled:opacity-60"
            style={{
              background: "linear-gradient(135deg,#c76f56,#5e6b5f)",
            }}
          >
            Sign In →
          </button>

          <p className="text-center mt-6 text-sm text-muted-foreground">
            Don't have an account?{" "}
            <Link
              to="/signup"
              className="text-accent font-semibold hover:underline"
            >
              Sign Up
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
