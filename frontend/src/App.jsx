// Routes de l'application. Les 3 services partagent les mêmes pages :
// seul le paramètre :platform change.
import { useEffect } from "react";
import { Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import { isPlatformId, PLATFORMS } from "@/config/platforms";
import { PageShell } from "@/design-system/patterns/PageShell";
import HomePage from "@/pages/HomePage";
import LoginPage from "@/pages/LoginPage";
import AccountPage from "@/pages/AccountPage";
import PlatformHomePage from "@/pages/PlatformHomePage";
import OffersPage, { MapPage } from "@/pages/OffersPage";
import { HotelPage, HotelsPage } from "@/pages/HotelPages";
import { AboutPage, ContactPage, DestinationsPage, ServicesPage } from "@/pages/InfoPages";
import PaymentPage from "@/pages/PaymentPage";
import BecomeHostPage from "@/pages/BecomeHostPage";
import OfferFormPage from "@/pages/OfferFormPage";
import ManagePage from "@/pages/ManagePage";
import AdminPage from "@/pages/AdminPage";
import OfferPage from "@/pages/OfferPage";
import NotFoundPage, { NotFound } from "@/pages/NotFoundPage";

/** Remonte en haut à chaque changement de page, ou va jusqu'à l'ancre (#...). */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);
  return null;
}

function PlatformLayout() {
  const { platform } = useParams();
  const known = isPlatformId(platform);
  useEffect(() => {
    if (!known) return;
    document.title = `${PLATFORMS[platform].name} · Housing and Hosting`;
    return () => {
      document.title = "Housing and Hosting";
    };
  }, [platform, known]);
  if (!known) return <NotFoundPage />;
  return (
    <PageShell platform={platform}>
      <Outlet />
    </PageShell>
  );
}

/** Repart d'un composant neuf quand on change de service ou d'offre. */
function Fresh({ children: Page }) {
  const { platform, id } = useParams();
  return <Page key={`${platform}/${id ?? ""}`} />;
}

export default function App() {
  return (
    <>
      <ScrollManager />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/connexion" element={<LoginPage />} />
        <Route path="/compte" element={<AccountPage />} />
        <Route path="/destinations" element={<DestinationsPage />} />
        <Route path="/paiement/:id" element={<PaymentPage />} />
        <Route path="/devenir-hote" element={<BecomeHostPage />} />
        <Route path="/gestion" element={<ManagePage />} />
        <Route path="/gestion/annonce/:id?" element={<OfferFormPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/:platform" element={<PlatformLayout />}>
          <Route index element={<Fresh>{PlatformHomePage}</Fresh>} />
          <Route path="offres" element={<Fresh>{OffersPage}</Fresh>} />
          <Route path="carte" element={<Fresh>{MapPage}</Fresh>} />
          <Route path="hotels" element={<Fresh>{HotelsPage}</Fresh>} />
          <Route path="hotels/:id" element={<Fresh>{HotelPage}</Fresh>} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="a-propos" element={<AboutPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="*" element={<NotFound />} />
          <Route path="offres/:id" element={<Fresh>{OfferPage}</Fresh>} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
