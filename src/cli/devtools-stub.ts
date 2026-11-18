// Stub de react-devtools-core: ink lo importa (solo si DEV=true) para conectar
// con React DevTools en desarrollo. En el bundle del CLI no aplica → no-op.
const stub = {
	connectToDevTools: () => {},
}
export default stub
