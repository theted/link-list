import { Navigate, RouterProvider, createBrowserRouter } from "react-router";
import { ErrorPage, NotFound } from "@/routes/ErrorPage";
import { ListPage } from "./ListPage";
import App from "../App";

const router = createBrowserRouter([
  {
    path: "/",
    Component: App,
    errorElement: <ErrorPage />,
    children: [
      { index: true, Component: ListPage },
      { path: "categories/:id", Component: ListPage },
      // The splash page is the sign-in page now
      { path: "login", element: <Navigate to="/" replace /> },
    ],
  },
  { path: "*", Component: NotFound },
]);

export const AppWithRouter = () => <RouterProvider router={router} />;
