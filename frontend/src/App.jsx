import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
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

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/territorio" element={<Territorio />} />
        <Route path="/rutas" element={<Rutas />} />
        <Route path="/rutas/nueva" element={<RutaNueva />} />
        <Route path="/hitos" element={<Hitos />} />
        <Route path="/recorridos" element={<Recorridos />} />
        <Route path="/reportes" element={<Reportes />} />
        <Route path="/iniciar-sesion" element={<Login />} />
        <Route path="/crear-cuenta" element={<CrearCuenta />} />
        <Route path="/registro" element={<CrearCuenta />} />
        <Route path="/transporte" element={<Transporte />} />
        <Route path="/transporte/gestion" element={<GestionTransporte />} />
        <Route path="/experiencias" element={<Experiencias />} />
        <Route path="/experiencias/nueva" element={<ExperienciaNueva />} />
        {/* Las demás pantallas específicas se agregarán sobre esta base compartida */}
        <Route path="*" element={<Home />} />
      </Routes>
    </AuthProvider>
  );
}
