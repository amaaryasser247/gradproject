import { useState, useEffect } from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  useProfileQuery,
  useUpdateProfileMutation,
} from "@/queries/profile"
import { useAuth } from "@/auth/useAuth"
import { getInitials } from "@/utils/user"
import {
  User,
  Mail,
  Phone,
  MapPin,
  Store,
  Globe,
  Camera,
  Lock,
  Bell,
  Shield,
  CreditCard,
  Trash2,
  type LucideIcon,
} from "lucide-react"
import {
  vendorProfileSchema,
  type VendorProfileInput,
  type VendorProfileValues,
} from "@/schemas/forms.schema"

interface ProfileTab {
  id: string
  label: string
  icon: LucideIcon
}

export default function Profile() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState("personal")
  const [storeNameOverride, setStoreNameOverride] = useState<string | null>(null)
  const [website, setWebsite] = useState("")
  const [status, setStatus] = useState("")

  const { data: profileData } = useProfileQuery()
  const updateProfileMutation = useUpdateProfileMutation()

  const storeName = storeNameOverride ?? profileData?.vendorName ?? ""
  const logoImageUrl = profileData?.logoImageUrl ?? ""

  const {
    register,
    handleSubmit,
    reset,
    control,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<VendorProfileInput, unknown, VendorProfileValues>({
    resolver: zodResolver(vendorProfileSchema),
    defaultValues: {
      fullName: user?.fullName || "",
      email: user?.email || "",
      phone: "",
      location: "",
      bio: "",
    },
  })

  const formFullName = useWatch({ control, name: "fullName" })
  const formEmail = useWatch({ control, name: "email" })
  const formLocation = useWatch({ control, name: "location" })

  const headerName = formFullName?.trim() || user?.fullName || "Vendor"
  const headerInitials = getInitials(headerName, "V")
  const headerEmail = formEmail?.trim() || user?.email || ""
  const headerLocation = formLocation?.trim() || "Cairo, Egypt"

  useEffect(() => {
    if (!profileData) return
    reset({
      fullName: profileData.vendorName || user?.fullName || "",
      email: profileData.email || user?.email || "",
      phone: profileData.phoneNumber || "",
      location: profileData.location || "",
      bio: profileData.bio || "",
    })
  }, [profileData, reset, user?.email, user?.fullName])

  const onSavePersonal = async (values: VendorProfileValues) => {
    setStatus("Saving...")
    try {
      await updateProfileMutation.mutateAsync({
        vendorName: values.fullName,
        location: values.location,
        phoneNumber: values.phone,
        bio: values.bio,
        logoImageUrl,
      })
      setStoreNameOverride(values.fullName)
      setStatus("Profile updated successfully!")
      setTimeout(() => setStatus(""), 3000)
    } catch {
      setStatus("Failed to update profile.")
    }
  }

  const handleSaveStore = async () => {
    const current = getValues()
    setStatus("Saving...")
    try {
      await updateProfileMutation.mutateAsync({
        vendorName: storeName || current.fullName,
        location: current.location ?? "",
        phoneNumber: current.phone ?? "",
        bio: current.bio ?? "",
        logoImageUrl,
      })
      setStatus("Profile updated successfully!")
      setTimeout(() => setStatus(""), 3000)
    } catch {
      setStatus("Failed to update profile.")
    }
  }

  const tabs: ProfileTab[] = [
    { id: "personal", label: "Personal Info", icon: User },
    { id: "store", label: "Store Settings", icon: Store },
    { id: "security", label: "Security", icon: Lock },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "billing", label: "Billing", icon: CreditCard },
  ]

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      <div className="py-8 pr-8 pl-4 flex flex-col min-h-screen">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">Profile</h1>
          <p className="text-muted-foreground mt-1">
            Manage your account settings and preferences
          </p>
        </div>

        <div className="bg-card rounded-2xl shadow-sm border border-border p-6 mb-6 flex items-center gap-6">
          <div className="relative">
            <div className="w-24 h-24 rounded-2xl bg-accent flex items-center justify-center text-white text-3xl font-bold">
              {headerInitials}
            </div>
            <button className="absolute -bottom-2 -right-2 w-8 h-8 bg-accent rounded-full flex items-center justify-center text-white shadow-md hover:bg-[#a85e3a] transition-colors">
              <Camera size={14} />
            </button>
          </div>
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-foreground">{headerName}</h2>
            <p className="text-muted-foreground">Vendor · Casa Mood Store</p>
            <div className="flex items-center gap-4 mt-2">
              {headerEmail && (
                <span className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Mail size={14} /> {headerEmail}
                </span>
              )}
              <span className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin size={14} /> {headerLocation}
              </span>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="text-center px-6 py-3 bg-background rounded-2xl">
              <p className="text-2xl font-bold text-accent">47</p>
              <p className="text-xs text-muted-foreground mt-1">Products</p>
            </div>
            <div className="text-center px-6 py-3 bg-background rounded-2xl">
              <p className="text-2xl font-bold text-accent">694</p>
              <p className="text-xs text-muted-foreground mt-1">Orders</p>
            </div>
            <div className="text-center px-6 py-3 bg-background rounded-2xl">
              <p className="text-2xl font-bold text-accent">4.8★</p>
              <p className="text-xs text-muted-foreground mt-1">Rating</p>
            </div>
          </div>
        </div>

        <div className="flex gap-6 flex-1">
          <div className="w-56 shrink-0">
            <div className="bg-card rounded-2xl shadow-sm border border-border p-3 flex flex-col gap-1">
              {tabs.map((tab) => {
                const TabIcon = tab.icon
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 text-left ${
                      activeTab === tab.id
                        ? "bg-accent text-white shadow-sm"
                        : "text-muted-foreground hover:bg-background"
                    }`}
                  >
                    <TabIcon size={16} />
                    {tab.label}
                  </button>
                )
              })}

              <div className="mt-2 pt-2 border-t border-border">
                <button className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition-all duration-200 w-full">
                  <Trash2 size={16} />
                  Delete Account
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1">
            {activeTab === "personal" && (
              <form
                onSubmit={handleSubmit(onSavePersonal)}
                noValidate
                className="bg-card rounded-2xl shadow-sm border border-border p-6"
              >
                <h3 className="text-lg font-bold text-foreground mb-6">
                  Personal Information
                </h3>
                <div className="grid grid-cols-2 gap-5">
                  <div className="col-span-2">
                    <label
                      htmlFor="profile-fullname"
                      className="text-sm font-medium text-muted-foreground mb-1 block"
                    >
                      Full Name
                    </label>
                    <div
                      className={`flex items-center gap-2 border rounded-xl px-4 py-3 ${
                        errors.fullName
                          ? "border-red-400 ring-1 ring-red-400"
                          : "border-border"
                      }`}
                    >
                      <User size={16} className="text-gray-400" />
                      <input
                        id="profile-fullname"
                        aria-invalid={!!errors.fullName}
                        aria-describedby={
                          errors.fullName ? "profile-fullname-error" : undefined
                        }
                        {...register("fullName")}
                        className="flex-1 outline-none text-sm text-foreground bg-transparent"
                      />
                    </div>
                    {errors.fullName && (
                      <p
                        id="profile-fullname-error"
                        className="text-red-500 text-xs mt-1"
                      >
                        {errors.fullName.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="profile-email"
                      className="text-sm font-medium text-muted-foreground mb-1 block"
                    >
                      Email Address
                    </label>
                    <div
                      className={`flex items-center gap-2 border rounded-xl px-4 py-3 ${
                        errors.email
                          ? "border-red-400 ring-1 ring-red-400"
                          : "border-border"
                      }`}
                    >
                      <Mail size={16} className="text-gray-400" />
                      <input
                        id="profile-email"
                        aria-invalid={!!errors.email}
                        aria-describedby={
                          errors.email ? "profile-email-error" : undefined
                        }
                        {...register("email")}
                        className="flex-1 outline-none text-sm text-foreground bg-transparent"
                      />
                    </div>
                    {errors.email && (
                      <p
                        id="profile-email-error"
                        className="text-red-500 text-xs mt-1"
                      >
                        {errors.email.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="profile-phone"
                      className="text-sm font-medium text-muted-foreground mb-1 block"
                    >
                      Phone Number
                    </label>
                    <div className="flex items-center gap-2 border border-border rounded-xl px-4 py-3">
                      <Phone size={16} className="text-gray-400" />
                      <input
                        id="profile-phone"
                        {...register("phone")}
                        className="flex-1 outline-none text-sm text-foreground bg-transparent"
                      />
                    </div>
                  </div>

                  <div className="col-span-2">
                    <label
                      htmlFor="profile-location"
                      className="text-sm font-medium text-muted-foreground mb-1 block"
                    >
                      Location
                    </label>
                    <div className="flex items-center gap-2 border border-border rounded-xl px-4 py-3">
                      <MapPin size={16} className="text-gray-400" />
                      <input
                        id="profile-location"
                        {...register("location")}
                        className="flex-1 outline-none text-sm text-foreground bg-transparent"
                      />
                    </div>
                  </div>

                  <div className="col-span-2">
                    <label
                      htmlFor="profile-bio"
                      className="text-sm font-medium text-muted-foreground mb-1 block"
                    >
                      Bio
                    </label>
                    <textarea
                      id="profile-bio"
                      rows={4}
                      {...register("bio")}
                      className="w-full border border-border rounded-xl px-4 py-3 outline-none text-sm text-foreground resize-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end mt-6 gap-4">
                  {status && (
                    <span
                      className={`text-sm ${
                        status.includes("Failed")
                          ? "text-red-500"
                          : "text-green-500"
                      }`}
                    >
                      {status}
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-accent hover:bg-[#a85e3a] text-white font-semibold px-6 py-3 rounded-xl transition-colors duration-200 disabled:opacity-60"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            )}

            {activeTab === "store" && (
              <div className="bg-card rounded-2xl shadow-sm border border-border p-6">
                <h3 className="text-lg font-bold text-foreground mb-6">
                  Store Settings
                </h3>
                <div className="flex flex-col gap-5">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground mb-1 block">
                      Store Name
                    </label>
                    <div className="flex items-center gap-2 border border-border rounded-xl px-4 py-3">
                      <Store size={16} className="text-gray-400" />
                      <input
                        className="flex-1 outline-none text-sm text-foreground"
                        value={storeName}
                        onChange={(e) => setStoreNameOverride(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-muted-foreground mb-1 block">
                      Website
                    </label>
                    <div className="flex items-center gap-2 border border-border rounded-xl px-4 py-3">
                      <Globe size={16} className="text-gray-400" />
                      <input
                        className="flex-1 outline-none text-sm text-foreground"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-muted-foreground mb-1 block">
                      Store Status
                    </label>
                    <div className="flex gap-3">
                      {["Active", "Vacation Mode", "Inactive"].map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`px-4 py-2 rounded-xl text-sm font-medium border transition-all duration-200 ${
                            s === "Active"
                              ? "bg-accent text-white border-[#C1714A]"
                              : "border-border text-muted-foreground hover:bg-background"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end mt-6 gap-4">
                  {status && (
                    <span
                      className={`text-sm ${
                        status.includes("Failed")
                          ? "text-red-500"
                          : "text-green-500"
                      }`}
                    >
                      {status}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveStore}
                    className="bg-accent hover:bg-[#a85e3a] text-white font-semibold px-6 py-3 rounded-xl transition-colors duration-200"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            )}

            {activeTab === "security" && (
              <div className="bg-card rounded-2xl shadow-sm border border-border p-6">
                <h3 className="text-lg font-bold text-foreground mb-6">
                  Security Settings
                </h3>
                <div className="flex flex-col gap-5">
                  {[
                    "Current Password",
                    "New Password",
                    "Confirm New Password",
                  ].map((label) => (
                    <div key={label}>
                      <label className="text-sm font-medium text-muted-foreground mb-1 block">
                        {label}
                      </label>
                      <div className="flex items-center gap-2 border border-border rounded-xl px-4 py-3">
                        <Lock size={16} className="text-gray-400" />
                        <input
                          type="password"
                          className="flex-1 outline-none text-sm text-foreground"
                          placeholder="••••••••"
                        />
                      </div>
                    </div>
                  ))}

                  <div className="bg-background rounded-xl p-4 flex items-center gap-3">
                    <Shield size={20} className="text-accent" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Two-Factor Authentication
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Add an extra layer of security to your account
                      </p>
                    </div>
                    <button className="ml-auto bg-accent text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-[#a85e3a] transition-colors">
                      Enable
                    </button>
                  </div>
                </div>

                <div className="flex justify-end mt-6">
                  <button className="bg-accent hover:bg-[#a85e3a] text-white font-semibold px-6 py-3 rounded-xl transition-colors duration-200">
                    Update Password
                  </button>
                </div>
              </div>
            )}

            {activeTab === "notifications" && (
              <div className="bg-card rounded-2xl shadow-sm border border-border p-6">
                <h3 className="text-lg font-bold text-foreground mb-6">
                  Notification Preferences
                </h3>
                <div className="flex flex-col gap-4">
                  {[
                    {
                      label: "New Orders",
                      desc: "Get notified when you receive a new order",
                    },
                    {
                      label: "Low Stock Alerts",
                      desc: "Alert when product stock falls below threshold",
                    },
                    {
                      label: "Payment Received",
                      desc: "Notify when a payment is processed",
                    },
                    {
                      label: "Product Reviews",
                      desc: "Get notified about new product reviews",
                    },
                    {
                      label: "Promotions & Offers",
                      desc: "Receive updates about platform promotions",
                    },
                  ].map(({ label, desc }, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-4 border border-border rounded-xl hover:bg-[#F9F6F3] transition-colors"
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {label}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {desc}
                        </p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          defaultChecked={i < 3}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-checked:bg-accent rounded-full transition-colors duration-200 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-card after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "billing" && (
              <div className="bg-card rounded-2xl shadow-sm border border-border p-6">
                <h3 className="text-lg font-bold text-foreground mb-6">
                  Billing & Payments
                </h3>

                <div className="bg-linear-to-r from-[#C1714A] to-[#a85e3a] rounded-2xl p-6 text-white mb-6">
                  <p className="text-sm opacity-80 mb-1">Current Plan</p>
                  <h4 className="text-2xl font-bold">Vendor Pro</h4>
                  <p className="text-sm opacity-80 mt-1">
                    $29/month · Renews on May 14, 2026
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  <h4 className="text-sm font-semibold text-muted-foreground uppercase">
                    Payment Methods
                  </h4>
                  {[
                    { type: "Visa", last4: "4242", expiry: "12/26" },
                    { type: "Mastercard", last4: "8891", expiry: "08/25" },
                  ].map(({ type, last4, expiry }, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-4 border border-border rounded-xl hover:bg-[#F9F6F3] transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-background rounded-xl flex items-center justify-center">
                          <CreditCard size={18} className="text-accent" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            {type} •••• {last4}
                          </p>
                          <p className="text-xs text-gray-400">
                            Expires {expiry}
                          </p>
                        </div>
                      </div>
                      <button className="text-xs text-red-400 hover:text-red-600 font-medium transition-colors">
                        Remove
                      </button>
                    </div>
                  ))}
                  <button className="mt-2 border border-dashed border-[#C1714A]/30 bg-[#fffaf7] text-accent font-semibold text-sm py-3 rounded-2xl hover:bg-orange-50 transition-colors">
                    + Add Payment Method
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
