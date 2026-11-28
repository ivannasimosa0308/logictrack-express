import { IonApp, setupIonicReact } from '@ionic/react';

/* CSS básico obligatorio de Ionic React v8 */
import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';

/* Utilidades CSS de Ionic */
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';

/* Paleta oscura siempre activa para baja luminosidad en almacén */
import '@ionic/react/css/palettes/dark.always.css';

import './theme/variables.css';
import { Home } from './pages/Home';

setupIonicReact();

export function App() {
  return (
    <IonApp>
      <Home />
    </IonApp>
  );
}

export default App;
