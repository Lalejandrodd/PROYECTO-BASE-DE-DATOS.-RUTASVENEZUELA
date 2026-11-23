import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      {/* Las pantallas específicas se agregarán sobre esta base compartida */}
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
