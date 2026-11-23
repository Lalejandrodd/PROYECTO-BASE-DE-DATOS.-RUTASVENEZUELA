import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Home from './pages/Home';
import Rutas from './pages/Rutas';
import Login from './pages/Login';
import CrearCuenta from './pages/CrearCuenta';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/rutas" element={<Rutas />} />
        <Route path="/iniciar-sesion" element={<Login />} />
        <Route path="/crear-cuenta" element={<CrearCuenta />} />
        <Route path="/registro" element={<CrearCuenta />} />
        {/* Las demás pantallas específicas se agregarán sobre esta base compartida */}
        <Route path="*" element={<Home />} />
      </Routes>
    </AuthProvider>
  );
}
