# OK Client

Monorepo completo del progetto **OK Client**, organizzato in modo ordinato:

```text
OK Client/
├── Ok Client Manager/     # App principale di gestione (Next.js, porta 3000)
├── Ok Client Chat/        # App chat clienti (Next.js, porta 3001)
└── Archivio Condiviso/    # Dati runtime e upload condivisi tra le due app (non tracciati su Git)
```

## Avvio locale

### 1. Ok Client Manager
```bash
cd "Ok Client Manager"
npm install
npm run dev
```
Disponibile su `http://localhost:3000`.

### 2. Ok Client Chat
```bash
cd "Ok Client Chat"
npm install
npm run dev
```
Disponibile su `http://localhost:3001`.

## Nota su `Archivio Condiviso`
I file JSON locali (`posts.json`, `shared-db.json`, `shared-activity.json`) e i file multimediali in `Archivio Condiviso/uploads/` sono esclusi da Git tramite `.gitignore` per proteggere dati personali e allegati.

Puoi sovrascrivere il percorso tramite la variabile d'ambiente `OKCLIENT_SHARED_DATA_DIR`.
