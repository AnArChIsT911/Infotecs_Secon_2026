import { Route, Routes } from "react-router-dom";
import Layout from "@/widgets/site-layout/Layout";
import HomePage from "@/pages/home/HomePage";
import GrantsPage from "@/pages/grants/GrantsPage";
import AcceleratorPage from "@/pages/accelerator/AcceleratorPage";
import NewsPage from "@/pages/news/NewsPage";
import AboutPage from "@/pages/about/AboutPage";
import ContactsPage from "@/pages/contacts/ContactsPage";
import PrivacyPage from "@/pages/privacy/PrivacyPage";
import NotFoundPage from "@/pages/not-found/NotFoundPage";
import AuthLayout from "@/widgets/auth-layout/AuthLayout";
import LoginPage from "@/pages/auth/login/LoginPage";
import RegisterPage from "@/pages/auth/register/RegisterPage";
import RecoverPage from "@/pages/auth/recover/RecoverPage";
import CabinetPage from "@/pages/auth/cabinet/CabinetPage";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/grants" element={<GrantsPage />} />
        <Route path="/accelerator" element={<AcceleratorPage />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contacts" element={<ContactsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route path="/auth" element={<AuthLayout />}>
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="recover" element={<RecoverPage />} />
        <Route path="cabinet" element={<CabinetPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
