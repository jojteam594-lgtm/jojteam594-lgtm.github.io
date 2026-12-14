# Guía: instalar una app propia en tu iPhone/iPad sin App Store

Proyecto: juego de mesa tipo D&D, PWA + servidor Node.js en LAN (WebSocket), empaquetable con Capacitor.
Fecha de redacción: diciembre 2026.

> **Nota de fiabilidad.** La investigación web de esta guía fue limitada: la documentación de Apple (TN3179) y la FAQ de AltStore no se pudieron leer completas con las herramientas disponibles. Lo marcado como **[verificado]** coincide con fuentes consultadas (resultados de búsqueda sobre AltStore/SideStore y foros/notas técnicas de Apple). Lo marcado como **[conocimiento general]** viene de lo que se sabe del ecosistema hasta la fecha pero no se pudo reconfirmar; lo marcado como **[incierto]** debe probarse en tu dispositivo. Las cifras (límites, precios, versiones de Xcode) cambian: confírmalas antes de depender de ellas.

---

## 1. PWA: "Añadir a pantalla de inicio" en Safari

**Pasos**
1. Arranca el servidor en el PC y abre en Safari del iPhone `http://IP-DEL-PC:PUERTO` (misma Wi-Fi).
2. Botón Compartir > "Añadir a pantalla de inicio".
3. Para que se abra a pantalla completa, el HTML debe incluir `<link rel="manifest">` y/o `<meta name="apple-mobile-web-app-capable" content="yes">`, más `apple-touch-icon` (iOS usa ese icono, no los del manifest, en versiones antiguas).

**Límites con HTTP en LAN** [conocimiento general]
- **Service workers**: requieren *contexto seguro* (HTTPS o `localhost`). `http://192.168.x.x` NO lo es, así que no hay service worker ni modo offline real. La app se instala como acceso directo, pero sin caché offline: si el servidor está apagado, no abre nada útil (de todos modos el juego necesita el servidor).
- **WebSocket `ws://` desde página `http://`**: funciona, no hay contenido mixto. Lo que sí falla: una página `https://` abriendo `ws://` (bloqueado como mixed content; habría que usar `wss://`).
- **Notificaciones push**: la Web Push en iOS exige iOS/iPadOS 16.4+, que la web esté añadida a la pantalla de inicio, y contexto seguro (HTTPS) + service worker. No funcionan con HTTP en LAN. Para un juego en LAN probablemente no las necesitas.
- Otras APIs "solo seguras" (`crypto.subtle`, `navigator.clipboard`, Wake Lock, etc.) tampoco están disponibles en HTTP. Si usas Wake Lock para que la pantalla no se apague, no funcionará.
- Almacenamiento: los datos de una web en Safari normal pueden purgarse tras días sin uso (ITP); las PWA instaladas están en general exentas, pero no lo des por garantizado: guarda el estado importante en el servidor.

**Cómo conseguir HTTPS en LAN (si lo quieres)** [conocimiento general]
- `mkcert` en el PC + instalar la CA raíz en el iPhone (AirDrop/archivo .pem > Ajustes > General > VPN y gestión de dispositivos para instalarlo, y luego Ajustes > General > Información > Ajustes de confianza de certificados para activar la confianza total). Funciona, pero es engorroso.
- Un dominio propio con DNS apuntando a la IP privada y certificado Let's Encrypt por reto DNS-01: sin avisos en el móvil, pero necesitas dominio.
- Túnel (Cloudflare Tunnel, Tailscale Serve/Funnel): da HTTPS válido, pero el tráfico sale de la LAN o requiere cuenta/instalación.

**Veredicto**: es la opción más fácil (cero coste, cero firma, sin caducidad), válida si no necesitas service worker ni push.

---

## 2. Capacitor + Xcode (requiere Mac)

Base común:
```
npm i @capacitor/core @capacitor/cli @capacitor/ios
npx cap init "NombreApp" com.tuusuario.juego --web-dir=www
npx cap add ios
npx cap sync ios
npx cap open ios      # abre Xcode
```
En el iPhone activa **Modo desarrollador** (Ajustes > Privacidad y seguridad > Modo desarrollador, iOS 16+; reinicia). Conecta por cable (o Wi-Fi tras la primera vez), elige tu dispositivo en Xcode, y en *Signing & Capabilities* selecciona tu Team y un Bundle ID único.
La primera vez, en el iPhone: Ajustes > General > VPN y gestión de dispositivos > confiar en tu perfil de desarrollador.

### 2a. Apple ID gratuito ("Personal Team")
- La app firmada caduca a los **7 días**; pasado ese plazo no abre hasta reinstalarla desde Xcode (los datos suelen conservarse si reinstalas sin desinstalar, **[incierto]**).
- Límite de **3 apps activas** por dispositivo con cuenta gratuita **[verificado en varias fuentes para AltStore; mismo sistema de provisioning]** y un límite de **10 App IDs nuevos por semana** por cuenta **[conocimiento general]**.
- Sin TestFlight, sin push remotas, capacidades (entitlements) limitadas.
- Coste: 0. Requiere Mac con Xcode.

### 2b. Cuenta de desarrollador de pago (Apple Developer Program)
- 99 USD/año **[conocimiento general; confirmar precio/IVA en tu país]**.
- Builds de desarrollo instaladas por Xcode duran ~1 año (según caducidad del perfil).
- **TestFlight**: subes el build a App Store Connect y lo instalas desde la app TestFlight; cada build caduca a los **90 días**; testers internos (hasta 100, miembros de tu equipo) sin revisión de Apple; externos requieren revisión beta **[conocimiento general]**. Para TestFlight sigues necesitando un Mac (o CI macOS) para generar el archivo firmado.
- Sin límite práctico de 3 apps.

---

## 3. AltStore / SideStore / Sideloadly

Todos re-firman un `.ipa` con tu Apple ID y lo instalan. Con Apple ID gratuito: **caducidad 7 días y máximo 3 apps activas** **[verificado]** (10 con cuenta de pago según una fuente secundaria, **[incierto]**). Recomendación habitual: usar un Apple ID secundario **[verificado como recomendación en guías]**.

| Herramienta | Qué es | Requisitos | Renovación | SO del PC |
|---|---|---|---|---|
| **AltStore (Classic)** | App en el iPhone + "AltServer" en el PC | PC encendido en la misma Wi-Fi, Modo desarrollador, Apple ID | Automática en segundo plano mientras AltServer esté accesible; si no, manual | Windows y macOS oficialmente; en Windows AltServer requiere iTunes e iCloud descargados de apple.com (no Microsoft Store) **[conocimiento general]**. Linux: solo ports no oficiales (AltServer-Linux) **[conocimiento general, incierto]** |
| **SideStore** | Fork de AltStore que renueva en el propio iPhone usando una VPN local, sin servidor en el PC tras la configuración inicial **[verificado en descripción del proyecto]** | Configuración inicial con un PC (genera un "pairing file"), Wi-Fi para refrescar | Desde el propio iPhone | Windows, macOS y Linux para la configuración inicial **[conocimiento general]**; el proceso es más técnico y cambia con frecuencia: sigue su documentación oficial |
| **Sideloadly** | App de escritorio: arrastras el `.ipa`, cable USB (Wi-Fi opcional) | Apple ID, cable | Manual cada 7 días (tiene modo de renovación automática con la app abierta, **[incierto]**) | Windows y macOS (no Linux) **[conocimiento general]** |

**Sin Mac**: el flujo recomendable es generar el `.ipa` sin firmar en CI (apartado 4), descargarlo y usarlo en Sideloadly (Windows) o AltStore/SideStore. Con **AltStore PAL** (tienda alternativa, solo UE por DMA) no es aplicable si no vives en la UE.

Aviso: re-firmar con herramientas de terceros implica darles tus credenciales Apple (usa cuenta secundaria y contraseña de aplicación/2FA según indique cada herramienta).

---

## 4. Build de iOS sin Mac

Necesitas macOS en algún sitio para ejecutar `xcodebuild`. Opciones:
- **GitHub Actions** con runners `macos-*`: en repos **públicos** son gratuitos; en privados consumen minutos con multiplicador alto (macOS cuenta ×10 **[conocimiento general, confirmar en la página de billing]**). Este repo (`*.github.io`) es público.
- **Codemagic**, **Bitrise**, **Ionic Appflow** (su servicio de build fue descontinuado; no lo uses **[conocimiento general, incierto]**): tienen planes gratuitos limitados de minutos en macOS; revisa límites actuales.
- Alquilar un Mac en la nube (MacinCloud, etc.): de pago por hora.

### Workflow de ejemplo: `.ipa` sin firmar para sideloading
Guárdalo como `.github/workflows/ios-unsigned.yml`. Supone que tu web está en `www/` (ajusta `webDir`) y que existe `package.json` con Capacitor. Los nombres del esquema (`App`) son los que genera Capacitor por defecto. Capacitor ≥ 7/8 puede usar Swift Package Manager en lugar de CocoaPods (proyecto `.xcodeproj` en vez de `.xcworkspace`): el script detecta ambos casos, pero **no se probó** aquí, ajusta si falla.

```yaml
name: iOS unsigned IPA
on:
  workflow_dispatch:
  push:
    tags: ['v*']

jobs:
  build:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      - run: npm ci
      # Si tu web necesita build, descomenta:
      # - run: npm run build

      # Genera ios/ si no está versionado en el repo
      - name: Add iOS platform if missing
        run: |
          if [ ! -d ios ]; then npx cap add ios; fi
          npx cap sync ios

      - name: Build unsigned archive
        working-directory: ios/App
        run: |
          if [ -d App.xcworkspace ]; then TARGET="-workspace App.xcworkspace"; else TARGET="-project App.xcodeproj"; fi
          xcodebuild archive $TARGET \
            -scheme App \
            -configuration Release \
            -sdk iphoneos \
            -destination 'generic/platform=iOS' \
            -archivePath "$RUNNER_TEMP/App.xcarchive" \
            CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=""

      - name: Package .ipa
        run: |
          mkdir -p "$RUNNER_TEMP/ipa/Payload"
          cp -R "$RUNNER_TEMP/App.xcarchive/Products/Applications/App.app" "$RUNNER_TEMP/ipa/Payload/"
          (cd "$RUNNER_TEMP/ipa" && zip -qry "$GITHUB_WORKSPACE/App-unsigned.ipa" Payload)

      - uses: actions/upload-artifact@v4
        with:
          name: App-unsigned-ipa
          path: App-unsigned.ipa
```
Uso: Actions > run workflow > descargar el artefacto > abrir en Sideloadly/AltStore/SideStore, que lo firmarán con tu Apple ID. Si cambia el nombre del producto, ajusta `App.app`. Para TestFlight/firma de pago habría que añadir certificado y perfil como *secrets* (no cubierto aquí).

---

## 5. Permisos de red local en iOS

Fuente principal: Apple TN3179 "Understanding local network privacy" (no se pudo leer completa; lo siguiente es un resumen cruzado con foros de desarrolladores).
- Desde iOS 14, las apps que acceden a dispositivos de la LAN deben declarar **`NSLocalNetworkUsageDescription`** en `Info.plist` (texto del aviso al usuario). Sin ella el usuario no ve el aviso y el acceso puede fallar **[verificado vía documentación de plugin de terceros y foros]**.
- **`NSBonjourServices`** solo hace falta si descubres servicios por Bonjour/mDNS (p. ej. `_dnd._tcp`). Si el usuario escribe la IP del servidor a mano, no es imprescindible, pero declararla es inocuo. Descubrimiento por multicast/broadcast propio puede requerir además un entitlement de Apple **[conocimiento general, incierto]**.
- Según TN3179, el tráfico de **WKWebView/Safari** no está sujeto igual al permiso de red local **[reportado por los resultados de búsqueda; no confirmado leyendo la nota; incierto]**. Como la WebView de Capacitor es un WKWebView, puede que un `ws://` desde JS funcione sin aviso, pero **pruébalo en un dispositivo real** (en simulador el aviso no aparece **[verificado en foros]**).
- Los foros reportan comportamiento inconsistente en iOS 17/18 (el aviso no sale, o la conexión sigue funcionando tras denegarlo) **[verificado en hilos de foros de Apple]**. Si falla, revisa Ajustes > Privacidad y seguridad > Red local.
- **App Transport Security (ATS)**: bloquea HTTP/`ws://` en cargas gestionadas por el sistema. La clave `NSAppTransportSecurity > NSAllowsLocalNetworking = true` permite cargas sin cifrar a direcciones IP, nombres sin dominio y `.local` sin desactivar ATS para el resto **[conocimiento general]**. Una respuesta de foro indica que ATS (p. ej. `NSAllowsArbitraryLoads`) **no** sustituye al permiso de red local **[verificado]**: son dos mecanismos distintos. Si `NSAllowsLocalNetworking` no basta para tu `ws://` desde la WebView, el recurso es `NSAllowsArbitraryLoads` (más permisivo, solo para uso personal).

Ejemplo de `ios/App/App/Info.plist`:
```xml
<key>NSLocalNetworkUsageDescription</key>
<string>Para conectar con el servidor de la partida en tu red local.</string>
<key>NSBonjourServices</key>
<array><string>_dndmesa._tcp</string></array>
<key>NSAppTransportSecurity</key>
<dict>
  <key>NSAllowsLocalNetworking</key><true/>
</dict>
```
Otras notas: en Capacitor, la web se sirve desde `capacitor://localhost` en iOS, así que el `ws://IP:puerto` es una conexión a otro origen: el servidor Node debe aceptar ese `Origin` si lo valida. La clave `server.cleartext` de `capacitor.config` es de Android, no de iOS. Si usas `server.url` para cargar la web directamente desde el PC, volverás a las limitaciones de HTTP de la sección 1 y ATS aplicará a esa carga.

---

## 6. Recomendación final, de más fácil a más difícil

1. **PWA en Safari** (HTTP en LAN): 0 coste, 5 minutos, sin caducidad. Ideal si basta con la web; renuncias a service worker/push. Si quieres service worker, añade HTTPS (mkcert o dominio+Let's Encrypt).
2. **GitHub Actions (.ipa sin firmar) + Sideloadly (Windows/Mac)**: lo mejor si quieres app nativa sin Mac. Gratis; tocará renovar cada 7 días y máximo 3 apps.
3. **Lo mismo con AltStore o SideStore** para renovación semi/automática (SideStore más técnico; Linux solo con herramientas no oficiales).
4. **Capacitor + Xcode con Apple ID gratuito** (si tienes un Mac): sencillo pero caduca a 7 días.
5. **Cuenta de pago 99 USD/año + TestFlight**: la más cómoda a largo plazo (90 días por build, o 1 año en instalación directa), pero con coste y proceso de App Store Connect.

Prueba siempre primero en un dispositivo real la conexión `ws://` a la LAN dentro de la app Capacitor, porque es el punto más incierto.

### Fuentes consultadas
- Resultados de búsqueda sobre AltStore/SideStore/Sideloadly (Engadget, WhistleOut, XDA, GitHub SideStore/SideStore, etc.).
- Apple Developer: TN3179 Understanding local network privacy; hilos de foros de desarrolladores de Apple sobre red local en iOS 17/18.
