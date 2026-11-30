# SmartStock · Infraestructura e integración

Repositorio de integración de SmartStock, una aplicación distribuida para gestionar inventario, ventas y compras con reposición asistida por IA. Centraliza los contratos entre servicios y la configuración para ejecutar el proyecto en local y en Kubernetes.

**Stack** · Docker Compose, Kubernetes con kind, Kustomize, PostgreSQL, Apache Kafka en modo KRaft, GitHub Actions y GHCR.

## Repositorios

Los repositorios se clonan como carpetas hermanas bajo `SmartStock/`.

| Repositorio | Componente |
|---|---|
| `smartstock-inventario` | Microservicio de existencias en Go. |
| `smartstock-ventas` | Microservicio de ventas en Java y Spring Boot. |
| `smartstock-compras` | Microservicio de abastecimiento en C# y .NET. |
| `smartstock-gateway` | API Gateway y BFF en NestJS. |
| `smartstock-front` | Interfaz web en React y TypeScript. |
| `smartstock-mcp` | Agente de reposición y servidor MCP. |
| `smartstock-infra` | Entornos, despliegue y contratos compartidos. |

## Arquitectura

```mermaid
flowchart TD
    F["Frontend"] -->|"GraphQL"| G["Gateway"]
    G -->|"gRPC"| I["Inventario"]
    G -->|"gRPC"| V["Ventas"]
    G <-->|"Kafka"| C["Compras"]
    G <-->|"REST interno"| M["Agente y servidor MCP"]
    V -->|"gRPC"| I
    I -->|"Kafka"| C
```

El Gateway expone el acceso al frontend. Inventario, Ventas, Compras y el registro asíncrono del Gateway mantienen bases PostgreSQL propias. Kafka transporta las alertas de reposición y las solicitudes/resultados de Compras. El Gateway inicia los análisis del agente MCP por REST interno y el agente consulta los datos a través del Gateway.

## Entornos y contratos

- **Docker Compose.** Entorno local de ventas/inventario y del intercambio Gateway–Compras, con una prueba reproducible de las seis operaciones y recuperación tras reinicios; consulta [arranque y demostración](compose/README.md).
- **Kubernetes.** Entorno local implementado mediante kind y Kustomize, con despliegues independientes para los microservicios, PostgreSQL, Kafka, almacenamiento persistente y acceso web mediante Nginx. Consulta las instrucciones de despliegue de Kubernetes.
- **Contratos.** `contracts/` contiene las definiciones Protobuf, el esquema GraphQL y los esquemas Kafka de alertas, solicitudes y resultados de Compras. Véase [la guía de contratos](contracts/README.md) para sus reglas, distribución y validación.
- **CI e imágenes.** Inventario cuenta con integración continua mediante GitHub Actions y publicación de imágenes versionadas en GHCR. Kubernetes permite consumir estas imágenes mediante un overlay de Kustomize. La publicación de los demás servicios queda pendiente de integración.

Cada repo de aplicación mantiene su código y sus dependencias. Este repo se ocupa de cómo se conectan y ejecutan juntos.


## Despliegue en Kubernetes

El entorno Kubernetes permite ejecutar SmartStock mediante un clúster local de kind, utilizando los manifiestos ubicados en `k8s/` y administrados mediante Kustomize.

### Requisitos

- Docker Desktop.
- kind.
- kubectl.
- Git.
- Repositorios de SmartStock clonados como carpetas hermanas.

### 1. Crear el clúster

```powershell
kind create cluster --name smartstock --image kindest/node:v1.32.2
kubectl get nodes
```

Se utilizó Kubernetes 1.32.2 para mantener la compatibilidad con el entorno local de Docker Desktop durante la implementación.

### 2. Construir las imágenes

Desde el directorio `smartstock-infra`, ejecutar:

```powershell
docker build -t smartstock-inventory:local ../smartstock-inventario
docker build -t smartstock-sales:local ../smartstock-ventas
docker build -t smartstock-compras:local ../smartstock-compras
docker build -t smartstock-gateway:local ../smartstock-gateway
docker build -t smartstock-front:local --build-arg VITE_GRAPHQL_URL=/graphql ../smartstock-front
```

### 3. Cargar las imágenes en kind

```powershell
kind load docker-image smartstock-inventory:local smartstock-sales:local smartstock-compras:local smartstock-gateway:local smartstock-front:local --name smartstock
```

### 4. Desplegar SmartStock

```powershell
kubectl apply -k ./k8s
```

Verificar los recursos:

```powershell
kubectl get pods,svc,pvc,jobs -n smartstock
```

Los Pods de los servicios permanentes deben alcanzar el estado Running y estar listos. El Job `kafka-init` debe finalizar en estado Completed.

### 5. Acceder a la aplicación

```powershell
kubectl port-forward -n smartstock svc/web 8085:80
```

Abrir en el navegador:

http://localhost:8085

Mantener abierta la terminal mientras se utiliza la aplicación.

### Componentes desplegados

| Componente | Tecnología |
|---|---|
| Inventario | Go y gRPC |
| Ventas | Java 21 y Spring Boot |
| Compras | C# y .NET 10 |
| Gateway | NestJS y GraphQL |
| Frontend | React y TypeScript |
| Proxy inverso | Nginx |
| Bases de datos | PostgreSQL 16 |
| Mensajería | Apache Kafka 4.1.1, KRaft |

El despliegue utiliza cuatro bases de datos PostgreSQL independientes y cinco PersistentVolumeClaims para conservar los datos durante el reemplazo de los Pods.

### Topics de Kafka

- `inventory.stock_low.v1`
- `purchases.requests.v1`
- `purchases.results.v1`

Los topics se crean automáticamente mediante el Job `kafka-init`.

### Validación funcional

Se verificó el flujo integrado de ventas, inventario y reposición mediante el producto inicial `SKU-001`.

| Indicador | Antes | Después |
|---|---:|---:|
| Stock disponible | 10 | 7 |
| Unidades vendidas | 0 | 3 |
| Productos críticos | 0 | 1 |
| Necesidades de reposición | 0 | 1 |

La prueba confirmó el descuento de existencias, la persistencia en PostgreSQL, la publicación del evento en Kafka y la generación de una necesidad de reposición visible en el Dashboard.

### Solución de problemas

Si al actualizar los manifiestos aparece un error de inmutabilidad en el Job `kafka-init`, ejecutar:

```powershell
kubectl delete job kafka-init -n smartstock
kubectl apply -k ./k8s
kubectl wait --for=condition=complete job/kafka-init -n smartstock --timeout=180s
```

Esta operación no elimina Kafka ni sus topics.

### Alcance y consideraciones

- Configuración destinada a desarrollo y demostración local.
- Las credenciales utilizadas corresponden al entorno local.
- El despliegue base utiliza imágenes construidas y cargadas localmente en kind. El overlay GHCR permite utilizar la imagen remota de Inventario.
- La integración real del agente MCP continúa pendiente.
- El entorno no está configurado para alta disponibilidad ni producción.


## Despliegue con imágenes de GHCR

El proyecto dispone de un overlay de Kustomize ubicado en
`overlays/ghcr/`, que permite consumir imágenes versionadas
desde GitHub Container Registry.

Actualmente, Inventario cuenta con publicación automatizada
mediante GitHub Actions. La imagen se publica después de
superar las pruebas, la validación de cobertura y la
construcción Docker.

### Imagen publicada

`ghcr.io/andresghr2015/smartstock-inventario:sha-015d20a2a7384a1df675d87ecc1fe9b3664f16b5`

La imagen es pública y no requiere credenciales adicionales
para su descarga.

### Aplicar el overlay

Con el clúster creado y las imágenes locales de los demás
servicios construidas y cargadas en kind, ejecutar:

```powershell
kubectl apply -k ./overlays/ghcr
```

Verificar el despliegue:

```powershell
kubectl rollout status deployment/inventory -n smartstock --timeout=180s
kubectl get pods -n smartstock
```

Comprobar la imagen utilizada:

```powershell
kubectl get pods -n smartstock -l app=inventory -o custom-columns="POD:.metadata.name,IMAGE:.spec.containers[0].image,IMAGE_ID:.status.containerStatuses[0].imageID"
```

### Modalidades de despliegue

| Componente | Base local | Overlay GHCR |
|---|---|---|
| Inventario | Local | GHCR |
| Ventas | Local | Local |
| Compras | Local | Local |
| Gateway | Local | Local |
| Frontend | Local | Local |

Ambas modalidades reutilizan los mismos manifiestos y
volúmenes persistentes.

Para volver al despliegue local, ejecutar:

```powershell
kubectl apply -k ./k8s
```

### Validación

Se verificó correctamente la descarga y ejecución de la
imagen de Inventario desde GHCR, manteniendo operativos
los demás componentes del clúster.

La incorporación de las imágenes de los restantes
microservicios podrá realizarse progresivamente mediante
la sección `images` del overlay.
