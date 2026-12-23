import { useEffect } from "react";
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation, useNavigate } from "react-router";
import { Layout, Menu, Typography } from "antd";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "./redux/store";
import { loadMe } from "./redux/meSlice";
import ModelsPage from "./pages/ModelsPage";
import ModelDetailPage from "./pages/ModelDetailPage";
import OntologiesPage from "./pages/OntologiesPage";
import OntologyDetailPage from "./pages/OntologyDetailPage";
import TokenPage from "./pages/TokenPage";

function LayoutShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    void dispatch(loadMe());
  }, [dispatch, location.pathname]);

  const selectedKey = location.pathname.startsWith("/ontologies") ? "ontologies" : "models";

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Layout.Header style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <Typography.Title level={4} style={{ color: "#fff", margin: 0 }}>
          AT Ontology
        </Typography.Title>
        <Menu
          theme="dark"
          mode="horizontal"
          selectedKeys={[selectedKey]}
          items={[
            { key: "models", label: "Модели онтологий" },
            { key: "ontologies", label: "Онтологии" },
          ]}
          onClick={({ key }) => navigate(key === "ontologies" ? "/ontologies" : "/models")}
          style={{ flex: 1, minWidth: 0 }}
        />
      </Layout.Header>
      <Layout.Content>
        <Outlet />
      </Layout.Content>
    </Layout>
  );
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <LayoutShell />,
    children: [
      { index: true, element: <Navigate to="/models" replace /> },
      { path: "models", element: <ModelsPage /> },
      { path: "models/:id", element: <ModelDetailPage /> },
      { path: "ontologies", element: <OntologiesPage /> },
      { path: "ontologies/:id", element: <OntologyDetailPage /> },
      { path: "token", element: <TokenPage /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
