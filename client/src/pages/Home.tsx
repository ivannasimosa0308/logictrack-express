import {
  IonButton,
  IonContent,
  IonHeader,
  IonPage,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { usePackages } from '../hooks/usePackages';

/**
 * Vista mínima de verificación de Fase 1 (andamiaje + conexión al ViewModel).
 * En Fase 2 se sustituirá por la vista declarativa completa (segmento, buscador y lista deslizable).
 */
export function Home() {
  const { packages, stats, loading, error, reload } = usePackages();

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>LogiTrack Express</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <h1>Control de Cinta — Verificación Fase 1</h1>

        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <IonSpinner name="crescent" />
            <IonText>Conectando con la API y MongoDB Atlas...</IonText>
          </div>
        )}

        {!loading && error && (
          <div>
            <IonText color="danger">
              <p>{error}</p>
            </IonText>
            <IonButton onClick={reload}>Reintentar conexión</IonButton>
          </div>
        )}

        {!loading && !error && (
          <div>
            <p>
              Conexión verificada. Paquetes recibidos: <strong>{packages.length}</strong>
            </p>
            <ul>
              <li>Total en BD: {stats.total}</li>
              <li>En tránsito: {stats.inTransit}</li>
              <li>Inspeccionados: {stats.inspected}</li>
              <li>Rechazados: {stats.rejected}</li>
            </ul>
          </div>
        )}
      </IonContent>
    </IonPage>
  );
}
