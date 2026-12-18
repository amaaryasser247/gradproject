import { Suspense, lazy } from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import { QueryClientProvider } from "@tanstack/react-query"
import "@fontsource/cinzel/latin-400.css"
import "@fontsource/cinzel/latin-500.css"
import "@fontsource/cinzel/latin-600.css"
import "@fontsource/cinzel/latin-700.css"
import "@fontsource/josefin-sans/latin-300.css"
import "@fontsource/josefin-sans/latin-400.css"
import "@fontsource/josefin-sans/latin-500.css"
import "@fontsource/josefin-sans/latin-600.css"
import "@fontsource/josefin-sans/latin-700.css"
import "./index.css"
import PageLoader from "@/components/PageLoader"
import ProtectedRoute from "@/components/ProtectedRoute"
import ScrollToTop from "@/components/ScrollToTop"
import { AuthProvider } from "@/auth/AuthProvider"
import { queryClient } from "@/queries/queryClient"

const ReactQueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-query-devtools").then((m) => ({
        default: m.ReactQueryDevtools,
      }))
    )
  : null

const App = lazy(() => import("@/pages/public/App"))
const Login = lazy(() => import("@/pages/public/Login"))
const SignUp = lazy(() => import("@/pages/public/SignUp"))
const Store = lazy(() => import("@/pages/public/Store"))
const NotFound = lazy(() => import("@/pages/public/NotFound"))

const DashboardLayout = lazy(() => import("@/layouts/DashboardLayout"))
const Upload = lazy(() => import("@/pages/designer/Upload"))
const MyProjects = lazy(() => import("@/pages/designer/MyProjects"))
const MyCatalogs = lazy(() => import("@/pages/designer/MyCatalogs"))
const ProjectDetails = lazy(() => import("@/pages/designer/ProjectDetails"))
const Catalog = lazy(() => import("@/pages/designer/Catalog"))

const VendorLayout = lazy(() => import("@/layouts/VendorLayout"))
const AddProduct = lazy(() => import("@/pages/vendor/AddProduct"))
const Products = lazy(() => import("@/pages/vendor/Products"))
const Categories = lazy(() => import("@/pages/vendor/Categories"))
const Analytics = lazy(() => import("@/pages/vendor/Analytics"))
const Inventory = lazy(() => import("@/pages/vendor/Inventory"))
const VendorProfile = lazy(() => import("@/pages/vendor/VendorProfile"))
const EditProduct = lazy(() => import("@/pages/vendor/EditProduct"))
const ProductPreview = lazy(() => import("@/pages/vendor/ProductsPreview"))

const rootElement = document.getElementById("root")
if (!rootElement) {
  throw new Error("Root element #root not found")
}

const handleLogoutClearCache = () => {
  queryClient.clear()
}

ReactDOM.createRoot(rootElement).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <ScrollToTop />
      <AuthProvider onLogout={handleLogoutClearCache}>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<App />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<SignUp />} />

            {/* Customer-facing store: requires login, allows any authenticated role */}
            <Route
              path="/vendor/store"
              element={
                <ProtectedRoute>
                  <Store />
                </ProtectedRoute>
              }
            />

            <Route
              path="/vendor"
              element={
                <ProtectedRoute allowedRoles={["vendor"]}>
                  <VendorLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="products" replace />} />
              <Route path="products" element={<Products />} />
              <Route path="add-product" element={<AddProduct />} />
              <Route path="categories" element={<Categories />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="inventory" element={<Inventory />} />
              <Route path="profile" element={<VendorProfile />} />
              <Route path="/vendor/edit-product" element={<EditProduct />} />
              <Route
                path="/vendor/product-preview"
                element={<ProductPreview />}
              />
            </Route>

            <Route
              path="/products"
              element={<Navigate to="/vendor/products" />}
            />
            <Route
              path="/add-product"
              element={<Navigate to="/vendor/add-product" />}
            />
            <Route
              path="/categories"
              element={<Navigate to="/vendor/categories" />}
            />

            {/* AI Studio: accessible to any authenticated user so tapping AI Studio never bounces to Store/Products */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="upload" replace />} />
              <Route path="upload" element={<Upload />} />
              <Route path="projects" element={<MyProjects />} />
              <Route path="catalogs" element={<MyCatalogs />} />
              <Route path="project/:id" element={<ProjectDetails />} />
              <Route path="catalog/:id" element={<Catalog />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
    {ReactQueryDevtools && (
      <Suspense fallback={null}>
        <ReactQueryDevtools initialIsOpen={false} />
      </Suspense>
    )}
  </QueryClientProvider>
)
