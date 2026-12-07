import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import Home from './pages/Home';
import Rutas from './pages/Rutas';
import RutaNueva from './pages/RutaNueva';
import Hitos from './pages/Hitos';
import Recorridos from './pages/Recorridos';
import Reportes from './pages/Reportes';
import Territorio from './pages/Territorio';
import Login from './pages/Login';
import CrearCuenta from './pages/CrearCuenta';
import Transporte from './pages/Transporte';               // Lilian
import GestionTransporte from './pages/GestionTransporte'; // Lilian
import Experiencias from './pages/Experiencias';           // Lilian
import ExperienciaNueva from './pages/ExperienciaNueva';   // Lilian
import ReportesGestion from './pages/ReportesGestion';     // Lilian
import MiPanel from './pages/MiPanel';                     // Andrés
import Incidencias from './pages/Incidencias';             // Andrés
import Resenas from './pages/Resenas';                     // Andrés
import Credenciales from './pages/Credenciales';           // Andrés
import ReportesAndres from './pages/ReportesAndres';       // Andrés

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/territorio" element={<Territorio />} />
        <Route path="/rutas" element={<Rutas />} />
        <Route
          path="/rutas/nueva"
          element={
            <ProtectedRoute allowedRoles={['administrador', 'guia', 'visitante']}>
              <RutaNueva />
            </ProtectedRoute>
          }
        />
        <Route path="/hitos" element={<Hitos />} />
        <Route path="/recorridos" element={<Recorridos />} />
        <Route path="/reportes" element={<Reportes />} />
        <Route path="/reportes/gestion" element={<ReportesGestion />} />
        <Route path="/iniciar-sesion" element={<Login />} />
        <Route path="/crear-cuenta" element={<CrearCuenta />} />
        <Route path="/registro" element={<CrearCuenta />} />
        <Route path="/transporte" element={<Transporte />} />
        <Route path="/transporte/gestion" element={<GestionTransporte />} />
        <Route path="/experiencias" element={<Experiencias />} />
        <Route path="/experiencias/nueva" element={<ExperienciaNueva />} />

        {/* Rutas del Módulo 4 + Actores (Andrés Gil) */}
        <Route
          path="/panel"
          element={
            <ProtectedRoute>
              <MiPanel key="resumen" initialTab="resumen" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pasaporte"
          element={
            <ProtectedRoute>
              <MiPanel key="pasaporte" initialTab="pasaporte" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/mi-perfil"
          element={
            <ProtectedRoute>
              <MiPanel key="perfil" initialTab="perfil" />
            </ProtectedRoute>
          }
        />
        <Route path="/incidencias" element={<Incidencias key="alertas" initialTab="alertas" />} />
        <Route path="/reportar-incidencia" element={<Incidencias key="reportar" initialTab="reportar" />} />
        <Route path="/resenas" element={<Resenas />} />
        <Route
          path="/credenciales"
          element={
            <ProtectedRoute>
              <Credenciales key="mis-credenciales" initialTab="mis-credenciales" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/validar-credencial"
          element={
            <ProtectedRoute allowedRoles={['guia', 'comercio_aliado', 'administrador']}>
              <Credenciales key="validar" initialTab="validar" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/mis-reportes"
          element={
            <ProtectedRoute allowedRoles={['guia', 'comercio_aliado', 'administrador']}>
              <ReportesAndres />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guia/reportes"
          element={
            <ProtectedRoute allowedRoles={['guia', 'administrador']}>
              <ReportesAndres />
            </ProtectedRoute>
          }
        />
        <Route
          path="/comercio/reportes"
          element={
            <ProtectedRoute allowedRoles={['comercio_aliado', 'administrador']}>
              <ReportesAndres />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Home />} />
      </Routes>
    </AuthProvider>
  );
}