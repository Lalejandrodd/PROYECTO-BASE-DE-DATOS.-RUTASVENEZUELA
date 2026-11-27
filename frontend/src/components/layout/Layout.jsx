import Header from './Header';
import Footer from './Footer';
import '../../styles/theme.css';

// flush: la página ya trae un hero a pantalla completa bajo el header (por ejemplo, el Home).
export default function Layout({ children, flush = false }) {
  return (
    <>
      <a className="skip" href="#contenido">Saltar al contenido</a>
      <Header />
      <main id="contenido" className={flush ? undefined : 'main--offset'}>{children}</main>
      <Footer />
    </>
  );
}
