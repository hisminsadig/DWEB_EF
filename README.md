# WallkiHealth

Prototipo educativo de monitoreo de salud para astronautas en misiones espaciales de larga duración.

## Funciones

- Registro diario de signos vitales y bienestar.
- Datos manuales o generados para demostración.
- Análisis explicable de rangos, alertas, acciones y criterios de escalamiento.
- Panel de astronauta y panel de médico de misión.
- Historial, gráficos por indicador, exportación CSV y vista de tripulación.
- Persistencia en SQLite y reconstrucción automática de alertas.
- Relación de indicadores con los cinco peligros de los vuelos espaciales de NASA HRP.
- Logo vectorial propio y diseño adaptable.

> WallkiHealth es un prototipo educativo. Sus alertas no constituyen diagnósticos médicos.

## Ejecutar

```powershell
cd C:\inetpub\wwwroot\nasa\wallkihealth
npm install --cache .npm-cache
npm start
```

El primer inicio crea el entorno Python e instala Flask. Abre `http://localhost:5000`.
La web y la API funcionan en el mismo puerto. La base SQLite se crea en
`backend/data/wallkihealth.db`.

Al presionar `Ctrl+C`, el script detiene el servidor completo.

## Acceso de demostración

- Administrador: `admin` / `adminmed`
- Tripulante: `valentina@wallkihealth.demo` / `Mision2026!`

Estas son las cuentas locales que se crean por defecto para la demostración. No se crea una cuenta de médico por defecto. Cambia las claves antes de usar el sistema fuera de una demostración.

El acceso con Google usa Google Identity Services. En producción se recomienda configurar
`GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID` y `GOOGLE_ADMIN_EMAIL` como variables de entorno.
El autorregistro de Google crea cuentas de astronauta y está limitado a 3 usuarios. El límite
se configura en el backend con `GOOGLE_REGISTRATION_LIMIT`.

## Almacenamiento

- Los usuarios, registros, atenciones y configuración se guardan en SQLite.
- Los logos personalizados se guardan en `backend/uploads`.
- El tema y el estado del menú permanecen como preferencias locales del navegador.
- En el primer acceso se migran automáticamente los datos anteriores de `localStorage`.

## Compilar

```powershell
npm run build
```

## Pruebas

```powershell
npm test
```
