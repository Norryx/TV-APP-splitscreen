import { useFolderPickupStore } from '../drive/useFolderPickupStore';
import { useAuthStore } from '../spotify/useAuthStore';
import { QrOverlay } from './QrOverlay';

export function LoginOverlay() {
  const login = useAuthStore((state) => state.login);
  const pickup = useFolderPickupStore((state) => state.pickup);

  if (login) {
    return (
      <QrOverlay
        state={login}
        heading="Přihlášení ke Spotify"
        hint="Po přihlášení to může trvat až minutu. Zpět (podržet) zavře."
      />
    );
  }
  return pickup ? (
    <QrOverlay
      state={pickup}
      heading="Složka s prezentacemi"
      hint="Na telefonu vlož odkaz na složku z Disku Google. Televizi to může trvat až minutu. Zpět (podržet) zavře."
    />
  ) : null;
}
