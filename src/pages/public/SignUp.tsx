import { useEffect, useState, type ChangeEvent } from "react"
import axios from "axios"
import { useForm, useWatch, type FieldErrors } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Link, useLocation, useNavigate } from "react-router-dom"
import BrandLogo from "@/components/BrandLogo"
import {
  User,
  Mail,
  Lock,
  Briefcase,
  Palette,
  Building2,
  Phone,
  MapPin,
  FileText,
  Image,
  MessageCircle,
  Eye,
  EyeOff,
} from "lucide-react"
import { getApiErrorMessage } from "@/services/api"
import { registerUser } from "@/services/authService"
import { getRoleHomePath } from "@/auth/AuthContext"
import { useAuth } from "@/auth/useAuth"
import { prefetchForRole } from "@/queries/prefetch"
import { compressImage } from "@/utils/image"
import {
  buildRegisterFormData,
  registerSchema,
  type RegisterInput,
  type RegisterValues,
} from "@/schemas/auth.schema"

type VendorErrors = FieldErrors<Extract<RegisterInput, { role: "vendor" }>>

interface LocationState {
  from?: { pathname?: string; search?: string; hash?: string }
}

export default function SignUp() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()
  const [logoPreview, setLogoPreview] = useState("")
  const [submitError, setSubmitError] = useState("")
  const [showPassword, setShowPassword] = useState(false)

  const fromState = (location.state as LocationState | null)?.from
  const fromPath = fromState?.pathname
    ? `${fromState.pathname}${fromState.search ?? ""}${fromState.hash ?? ""}`
    : null

  const {
    register,
    handleSubmit,
    control,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput, unknown, RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: "designer",
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      phone: "",
      agreed: false as unknown as true,
    },
  })

  const role = useWatch({ control, name: "role" })
  const vendorErrors = errors as VendorErrors

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview)
    }
  }, [logoPreview])

  const switchRole = (nextRole: "designer" | "vendor") => {
    setValue("role", nextRole, { shouldValidate: false })
    clearErrors()
    setSubmitError("")
  }

  const handleLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (logoPreview) URL.revokeObjectURL(logoPreview)
    setLogoPreview(URL.createObjectURL(file))
    setValue("logo" as never, file as never, { shouldValidate: true })
  }

  const handleClearLogo = () => {
    if (logoPreview) URL.revokeObjectURL(logoPreview)
    setLogoPreview("")
    setValue("logo" as never, undefined as never, { shouldValidate: true })
  }

  const onSubmit = async (values: RegisterValues) => {
    setSubmitError("")
    const preparedValues: RegisterValues =
      values.role === "vendor"
        ? { ...values, logo: await compressImage(values.logo) }
        : values
    const formData = buildRegisterFormData(preparedValues)

    try {
      const result = await registerUser(formData)
      const user = login({
        token: result.data.token,
        role: result.data.role ?? values.role,
        fullName: result.data.fullName ?? values.fullName,
        email: result.data.email ?? values.email,
      })

      const resolvedRole = user?.role ?? values.role
      prefetchForRole(resolvedRole)
      const target =
        fromPath && fromPath !== "/login" && fromPath !== "/signup"
          ? fromPath
          : resolvedRole === "vendor"
            ? getRoleHomePath(resolvedRole)
            : "/dashboard/upload"
      navigate(target, { replace: true })
    } catch (error: unknown) {
      // Backend returns an empty 500 when the email already exists
      if (axios.isAxiosError(error) && error.response?.status === 500) {
        setSubmitError(
          "This email may already be registered. Try signing in instead."
        )
      } else {
        setSubmitError(
          getApiErrorMessage(error, "Unable to create account. Please try again.")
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
          <BrandLogo variant="light" />
          <div>
            <h2 className="text-4xl font-bold">Join CASA MOOD Today</h2>
            <p className="mt-6 text-lg text-white/90 max-w-md">
              Start transforming interior designs into real market costs with
              AI-powered precision.
            </p>
          </div>
          <p className="text-sm text-white/80">
            Trusted by 500+ interior designers across Egypt
          </p>
        </div>
      </div>

      <div className="flex w-full lg:w-1/2 items-start justify-center px-8 py-12 overflow-y-auto">
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="w-full max-w-lg"
        >
          <h1 className="text-3xl font-bold text-foreground">Create Account</h1>
          <p className="mt-2 text-muted-foreground">
            Choose your role and get started in minutes
          </p>

          <div className="mt-8 flex gap-6">
            <button
              type="button"
              onClick={() => switchRole("designer")}
              className={`flex-1 cursor-pointer rounded-2xl p-6 text-center border-2 transition ${
                role === "designer"
                  ? "border-[#d97757] bg-[#f7e8e2]"
                  : "border-border bg-card"
              }`}
            >
              <Palette
                className={`mx-auto mb-3 ${
                  role === "designer" ? "text-accent" : "text-gray-400"
                }`}
              />
              <p className="font-semibold">Designer</p>
            </button>
            <button
              type="button"
              onClick={() => switchRole("vendor")}
              className={`flex-1 cursor-pointer rounded-2xl p-6 text-center border-2 transition ${
                role === "vendor"
                  ? "border-[#d97757] bg-[#f7e8e2]"
                  : "border-border bg-card"
              }`}
            >
              <Briefcase
                className={`mx-auto mb-3 ${
                  role === "vendor" ? "text-accent" : "text-gray-400"
                }`}
              />
              <p className="font-semibold">Vendor</p>
            </button>
          </div>

          <div className="mt-8 space-y-5">
            <div>
              <label htmlFor="signup-fullname" className="text-sm font-medium">
                Full Name
              </label>
              <div
                className={`mt-2 flex items-center bg-card rounded-xl px-4 py-3 shadow-sm ${
                  errors.fullName ? "ring-1 ring-red-400" : ""
                }`}
              >
                <User size={18} className="text-gray-400 mr-3" />
                <input
                  id="signup-fullname"
                  type="text"
                  placeholder="John Doe"
                  aria-invalid={!!errors.fullName}
                  aria-describedby={
                    errors.fullName ? "signup-fullname-error" : undefined
                  }
                  {...register("fullName")}
                  className="w-full outline-none bg-transparent"
                />
              </div>
              {errors.fullName && (
                <p
                  id="signup-fullname-error"
                  className="text-red-500 text-xs mt-1.5"
                >
                  ⚠ {errors.fullName.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="signup-email" className="text-sm font-medium">
                Email Address
              </label>
              <div
                className={`mt-2 flex items-center bg-card rounded-xl px-4 py-3 shadow-sm ${
                  errors.email ? "ring-1 ring-red-400" : ""
                }`}
              >
                <Mail size={18} className="text-gray-400 mr-3" />
                <input
                  id="signup-email"
                  type="email"
                  placeholder="designer@example.com"
                  aria-invalid={!!errors.email}
                  aria-describedby={
                    errors.email ? "signup-email-error" : undefined
                  }
                  {...register("email")}
                  className="w-full outline-none bg-transparent"
                />
              </div>
              {errors.email && (
                <p id="signup-email-error" className="text-red-500 text-xs mt-1.5">
                  ⚠ {errors.email.message}
                </p>
              )}
            </div>

            {role === "designer" && (
              <div>
                <label htmlFor="signup-designer-phone" className="text-sm font-medium">
                  Phone
                </label>
                <div className="mt-2 flex items-center bg-card rounded-xl px-4 py-3 shadow-sm">
                  <Phone size={18} className="text-gray-400 mr-3" />
                  <input
                    id="signup-designer-phone"
                    type="tel"
                    placeholder="+20 10 0000 0000"
                    {...register("phone")}
                    className="w-full outline-none bg-transparent"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="signup-password" className="text-sm font-medium">
                Password
              </label>
              <div
                className={`mt-2 flex items-center bg-card border rounded-xl px-4 py-3 shadow-xs transition-all focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 ${
                  errors.password ? "border-red-400 ring-1 ring-red-400" : "border-border"
                }`}
              >
                <Lock size={18} className="text-gray-400 mr-3 shrink-0" />
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Create a password"
                  aria-invalid={!!errors.password}
                  aria-describedby={
                    errors.password ? "signup-password-error" : undefined
                  }
                  {...register("password")}
                  className="w-full outline-none bg-transparent"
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
                <p
                  id="signup-password-error"
                  className="text-red-500 text-xs mt-1.5"
                >
                  ⚠ {errors.password.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-confirm-password"
                className="text-sm font-medium"
              >
                Confirm Password
              </label>
              <div
                className={`mt-2 flex items-center bg-card rounded-xl px-4 py-3 shadow-sm ${
                  errors.confirmPassword ? "ring-1 ring-red-400" : ""
                }`}
              >
                <Lock size={18} className="text-gray-400 mr-3" />
                <input
                  id="signup-confirm-password"
                  type="password"
                  placeholder="Confirm your password"
                  aria-invalid={!!errors.confirmPassword}
                  aria-describedby={
                    errors.confirmPassword
                      ? "signup-confirm-password-error"
                      : undefined
                  }
                  {...register("confirmPassword")}
                  className="w-full outline-none bg-transparent"
                />
              </div>
              {errors.confirmPassword && (
                <p
                  id="signup-confirm-password-error"
                  className="text-red-500 text-xs mt-1.5"
                >
                  ⚠ {errors.confirmPassword.message}
                </p>
              )}
            </div>

            {role === "vendor" && (
              <>
                <div className="flex items-center gap-3 pt-2">
                  <div className="flex-1 h-px bg-[#f0e6e0]" />
                  <span className="text-xs text-accent font-semibold uppercase tracking-widest">
                    Vendor Info
                  </span>
                  <div className="flex-1 h-px bg-[#f0e6e0]" />
                </div>

                <div>
                  <label htmlFor="signup-company" className="text-sm font-medium">
                    Company Name
                  </label>
                  <div className="mt-2 flex items-center bg-card rounded-xl px-4 py-3 shadow-sm">
                    <Building2 size={18} className="text-gray-400 mr-3" />
                    <input
                      id="signup-company"
                      type="text"
                      placeholder="Your company name"
                      {...register("companyName")}
                      className="w-full outline-none bg-transparent"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-vendor-phone" className="text-sm font-medium">
                    Phone
                  </label>
                  <div
                    className={`mt-2 flex items-center bg-card rounded-xl px-4 py-3 shadow-sm ${
                      vendorErrors.phone ? "ring-1 ring-red-400" : ""
                    }`}
                  >
                    <Phone size={18} className="text-gray-400 mr-3" />
                    <input
                      id="signup-vendor-phone"
                      type="tel"
                      placeholder="+20 10 0000 0000"
                      aria-invalid={!!vendorErrors.phone}
                      aria-describedby={
                        vendorErrors.phone ? "signup-vendor-phone-error" : undefined
                      }
                      {...register("phone")}
                      className="w-full outline-none bg-transparent"
                    />
                  </div>
                  {vendorErrors.phone && (
                    <p
                      id="signup-vendor-phone-error"
                      className="text-red-500 text-xs mt-1.5"
                    >
                      ⚠ {vendorErrors.phone.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="signup-whatsapp" className="text-sm font-medium">
                    WhatsApp Link
                  </label>
                  <div
                    className={`mt-2 flex items-center bg-card rounded-xl px-4 py-3 shadow-sm ${
                      vendorErrors.whatsAppLink ? "ring-1 ring-red-400" : ""
                    }`}
                  >
                    <MessageCircle size={18} className="text-gray-400 mr-3" />
                    <input
                      id="signup-whatsapp"
                      type="text"
                      placeholder="https://wa.me/20100000000"
                      aria-invalid={!!vendorErrors.whatsAppLink}
                      aria-describedby={
                        vendorErrors.whatsAppLink
                          ? "signup-whatsapp-error"
                          : undefined
                      }
                      {...register("whatsAppLink")}
                      className="w-full outline-none bg-transparent"
                    />
                  </div>
                  {vendorErrors.whatsAppLink && (
                    <p
                      id="signup-whatsapp-error"
                      className="text-red-500 text-xs mt-1.5"
                    >
                      ⚠ {vendorErrors.whatsAppLink.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="signup-location" className="text-sm font-medium">
                    Location
                  </label>
                  <div className="mt-2 flex items-center bg-card rounded-xl px-4 py-3 shadow-sm">
                    <MapPin size={18} className="text-gray-400 mr-3" />
                    <input
                      id="signup-location"
                      type="text"
                      placeholder="Cairo, Egypt"
                      {...register("location")}
                      className="w-full outline-none bg-transparent"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-bio" className="text-sm font-medium">
                    Bio
                  </label>
                  <div className="mt-2 flex items-start bg-card rounded-xl px-4 py-3 shadow-sm">
                    <FileText size={18} className="text-gray-400 mr-3 mt-0.5" />
                    <textarea
                      id="signup-bio"
                      rows={3}
                      placeholder="Tell us about your business..."
                      {...register("bio")}
                      className="w-full outline-none bg-transparent resize-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium">Logo Image</label>
                  <div className="mt-2">
                    <label className="flex flex-col items-center justify-center w-full cursor-pointer">
                      {logoPreview ? (
                        <div className="relative w-full flex items-center justify-center bg-card rounded-xl px-4 py-3 shadow-sm">
                          <img
                            src={logoPreview}
                            alt="Logo preview"
                            width={64}
                            height={64}
                            decoding="async"
                            className="h-16 w-16 object-contain rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault()
                              handleClearLogo()
                            }}
                            className="absolute top-2 right-2 text-xs text-gray-400 hover:text-red-400 transition"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <div
                          className={`flex items-center gap-3 w-full bg-card rounded-xl px-4 py-3 shadow-sm border-2 border-dashed hover:border-[#d97757] transition ${
                            vendorErrors.logo
                              ? "border-red-400 ring-1 ring-red-400"
                              : "border-border"
                          }`}
                        >
                          <Image size={18} className="text-gray-400" />
                          <span className="text-gray-400 text-sm">
                            Click to upload logo
                          </span>
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        aria-invalid={!!vendorErrors.logo}
                        aria-describedby={
                          vendorErrors.logo ? "signup-logo-error" : undefined
                        }
                        onChange={handleLogoChange}
                      />
                    </label>
                    {vendorErrors.logo && (
                      <p
                        id="signup-logo-error"
                        className="text-red-500 text-xs mt-1.5"
                      >
                        ⚠ {vendorErrors.logo.message}
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="mt-6 flex items-start gap-3.5 text-sm">
            <input
              id="signup-agreed"
              type="checkbox"
              aria-invalid={!!errors.agreed}
              aria-describedby={errors.agreed ? "signup-agreed-error" : undefined}
              {...register("agreed")}
              className="mt-0.5 w-5 h-5 accent-[#d97757] cursor-pointer shrink-0"
            />
            <label htmlFor="signup-agreed" className="leading-relaxed text-muted-foreground cursor-pointer">
              I agree to the{" "}
              <span className="text-accent font-semibold">Terms of Service</span>{" "}
              and{" "}
              <span className="text-accent font-semibold">Privacy Policy</span>
            </label>
          </div>
          {errors.agreed && (
            <p id="signup-agreed-error" className="text-red-500 text-xs mt-1.5">
              ⚠ {errors.agreed.message}
            </p>
          )}

          {submitError && (
            <p className="mt-4 text-sm text-red-500">⚠ {submitError}</p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-8 bg-accent hover:bg-accent-hover text-white py-4 text-lg rounded-full font-semibold shadow-lg transition flex items-center justify-center disabled:opacity-60"
          >
            {isSubmitting ? "Creating Account..." : "Create Account"}
          </button>

          <p className="text-center mt-6 text-sm">
            Already have an account?{" "}
            <Link
              to="/login"
              state={location.state}
              className="text-accent font-medium hover:underline"
            >
              Sign In
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
