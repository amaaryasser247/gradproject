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
import PageLoader from "./components/PageLoader"
import ProtectedRoute from "./ProtectedRoute"
import { AuthProvider } from "@/auth/AuthProvider"
import { queryClient } from "@/queries/queryClient"

const ReactQueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-query-devtools").then((m) => ({
        default: m.ReactQueryDevtools,
      }))
    )
  : null

const App = lazy(() => import("./App"))
const Login = lazy(() => import("./Login"))
const SignUp = lazy(() => import("./SignUp"))
const Upload = lazy(() => import("./Upload"))
const MyProjects = lazy(() => import("./MyProjects"))
const MyCatalogs = lazy(() => import("./MyCatalogs"))
const DashboardLayout = lazy(() => import("./DashboardLayout"))
const ProjectDetails = lazy(() => import("./ProjectDetails"))
const Catalog = lazy(() => import("./Catalog"))
const NotFound = lazy(() => import("./NotFound"))

const AddProduct = lazy(() => import("./AddProduct"))
const Products = lazy(() => import("./Products"))
const Categories = lazy(() => import("./Categories"))
const Analytics = lazy(() => import("./Analytics"))
const Inventory = lazy(() => import("./Inventory"))
const VendorProfile = lazy(() => import("./VendorProfile"))
const VendorLayout = lazy(() => import("./VendorLayout"))
const EditProduct = lazy(() => import("./EditProduct"))
const ProductPreview = lazy(() => import("./ProductsPreview"))
const Store = lazy(() => import("./Store"))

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
      <AuthProvider onLogout={handleLogoutClearCache}>
        <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<SignUp />} />

          {/* Customer-facing store: requires login, allows any authenticated role (designer or vendor) */}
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
            <Route path="/vendor/product-preview" element={<ProductPreview />} />
          </Route>

          <Route path="/products" element={<Navigate to="/vendor/products" />} />
          <Route
            path="/add-product"
            element={<Navigate to="/vendor/add-product" />}
          />
          <Route
            path="/categories"
            element={<Navigate to="/vendor/categories" />}
          />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={["designer"]}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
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
