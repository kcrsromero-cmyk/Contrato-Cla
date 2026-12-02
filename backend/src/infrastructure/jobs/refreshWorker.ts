import { prisma } from '../db/prisma';
import { Worker, Queue, Job } from 'bullmq';
import { logger } from '../logger';
import { redisWorkerClient } from '../redis/redisWorkerClient';
import { ProcurementService } from '../../modules/procurement/application/ProcurementService';
import { SocrataContractProvider } from '../../modules/procurement/infrastructure/SocrataContractProvider';

const connection = redisWorkerClient;

// Define Queues
export const datasetImportQueue = new Queue('dataset-import', { connection });
export const datasetNormalizationQueue = new Queue('dataset-normalization', { connection });

// shortcut: fixed concurrency, not driven by Socrata's actual rate limit — raise if Socrata
// starts throttling, lower if the DB pool gets exhausted during the nightly run.
const DATASET_IMPORT_CONCURRENCY = 5;

// Initialize Worker for importing
export const datasetImportWorker = new Worker('dataset-import', async (job: Job) => {
  logger.info(`Processing job ${job.id} for dataset import`);
  try {
    const socrataProvider = new SocrataContractProvider();
    const procurementService = new ProcurementService(socrataProvider);

    const currentDate = new Date();
    const yearStart = `${currentDate.getFullYear()}-01-01`;
    const yearEnd = `${currentDate.getFullYear()}-12-31`;

    if (job.data?.codigoEntidad) {
      await procurementService.getContracts({
        codigoEntidad: job.data.codigoEntidad,
        fechaDesde: yearStart,
        fechaHasta: yearEnd
      });
      await datasetNormalizationQueue.add('normalize', {
        sourceJobId: job.id,
        codigoEntidad: job.data.codigoEntidad,
        fechaDesde: yearStart,
        fechaHasta: yearEnd
      });
    } else {
      // Fan out one job per entity instead of looping in-process: the worker's own
      // concurrency parallelizes entities, and a crash only loses the jobs still queued,
      // not the whole run — each entity job is retried/logged independently by BullMQ.
      const entities = await prisma.entity.findMany({ select: { entityCode: true } });
      await datasetImportQueue.addBulk(
        entities.map(entity => ({
          name: 'import-entity',
          data: { codigoEntidad: entity.entityCode }
        }))
      );
      logger.info(`Fanned out ${entities.length} per-entity import jobs`);
    }

    logger.info(`Completed dataset import job ${job.id}`);

  } catch (error) {
    logger.error(`Failed job ${job.id} dataset import`, { error });
    throw error;
  }
}, { connection, concurrency: DATASET_IMPORT_CONCURRENCY });

datasetImportWorker.on('failed', (job, err) => {
  logger.error(`Job ${job?.id} failed with error ${err.message}`);
});

// Initialize Worker for normalization/similarity
export const datasetNormalizationWorker = new Worker('dataset-normalization', async (job: Job) => {
  logger.info(`Processing job ${job.id} for dataset normalization`);
  try {
    const socrataProvider = new SocrataContractProvider();
    const procurementService = new ProcurementService(socrataProvider);

    if (job.data?.codigoEntidad && job.data?.fechaDesde && job.data?.fechaHasta) {
       await procurementService.calculateSimilarity({
          codigoEntidad: job.data.codigoEntidad,
          fechaDesde: job.data.fechaDesde,
          fechaHasta: job.data.fechaHasta
       });
    }

    logger.info(`Completed dataset normalization job ${job.id}`);

  } catch (error) {
    logger.error(`Failed job ${job.id} dataset normalization`, { error });
    throw error;
  }
}, { connection });




// ─── Territorial sync — 3 queues independientes en cascada ───────────────────

export const departmentsQueue = new Queue('territorial-departments', { connection });
export const citiesQueue      = new Queue('territorial-cities',      { connection });
export const entitiesQueue    = new Queue('territorial-entities',    { connection });

// Worker 1: Departamentos → persiste en Postgres → dispara ciudades
export const departmentsWorker = new Worker('territorial-departments', async (job: Job) => {
  logger.info('Syncing departments from Socrata');
  const socrataProvider = new SocrataContractProvider();
  const departments = await socrataProvider.getDepartments();

  for (const name of departments) {
    await prisma.department.upsert({
      where: { name },
      update: {},
      create: { name }
    });
  }

  logger.info(`Departments synced: ${departments.length} — triggering cities sync`);
  await citiesQueue.add('sync-cities', {}, { priority: 2 });
}, { connection });

departmentsWorker.on('failed', (job, err) => {
  logger.error(`Departments job ${job?.id} failed: ${err.message}`);
});

// shortcut: fixed batch size, not driven by Socrata's actual rate limit — raise if Socrata
// starts throttling, lower if the DB pool gets exhausted during the sync.
const TERRITORIAL_SYNC_BATCH_SIZE = 10;

// Worker 2: Ciudades → persiste en Postgres → dispara entidades
export const citiesWorker = new Worker('territorial-cities', async (job: Job) => {
  logger.info('Syncing cities from Socrata');
  const socrataProvider = new SocrataContractProvider();
  const departments = await prisma.department.findMany();

  for (let i = 0; i < departments.length; i += TERRITORIAL_SYNC_BATCH_SIZE) {
    const batch = departments.slice(i, i + TERRITORIAL_SYNC_BATCH_SIZE);
    await Promise.all(batch.map(async (dept) => {
      const cities = await socrataProvider.getCities(dept.name);
      await Promise.all(cities.map(cityName => prisma.city.upsert({
        where: { departmentId_name: { departmentId: dept.id, name: cityName } },
        update: {},
        create: { name: cityName, departmentId: dept.id }
      })));
    }));
  }

  logger.info('Cities synced — triggering entities sync');
  await entitiesQueue.add('sync-entities', {}, { priority: 3 });
}, { connection });

citiesWorker.on('failed', (job, err) => {
  logger.error(`Cities job ${job?.id} failed: ${err.message}`);
});

// Worker 3: Entidades → persiste en Postgres — sin cachear aquí, el caché se llena por demanda
export const entitiesWorker = new Worker('territorial-entities', async (job: Job) => {
  logger.info('Syncing entities from Socrata');
  const socrataProvider = new SocrataContractProvider();
  const cities = await prisma.city.findMany({ include: { department: true } });

  for (let i = 0; i < cities.length; i += TERRITORIAL_SYNC_BATCH_SIZE) {
    const batch = cities.slice(i, i + TERRITORIAL_SYNC_BATCH_SIZE);
    await Promise.all(batch.map(async (city) => {
      const entities = await socrataProvider.getEntities(city.department.name, city.name);
      await Promise.all(entities.map(entity => prisma.entity.upsert({
        where: { entityCode: entity.codigo_entidad },
        update: {
          name: entity.nombre_entidad,
          nit: entity.nit_entidad,
          order: entity.orden,
          syncedAt: new Date()
        },
        create: {
          entityCode: entity.codigo_entidad,
          name: entity.nombre_entidad,
          nit: entity.nit_entidad,
          order: entity.orden,
          cityId: city.id,
          syncedAt: new Date()
        }
      })));
    }));
  }

  logger.info('Entities synced');
}, { connection });

entitiesWorker.on('failed', (job, err) => {
  logger.error(`Entities job ${job?.id} failed: ${err.message}`);
});

// ─── Audit log cleanup — audit_logs crece con cada request, nada más lo depura ──

const AUDIT_LOG_RETENTION_MS = 90 * 24 * 60 * 60 * 1000; // 90 días

export const auditLogCleanupQueue = new Queue('audit-log-cleanup', { connection });

export const auditLogCleanupWorker = new Worker('audit-log-cleanup', async (job: Job) => {
  const cutoff = new Date(Date.now() - AUDIT_LOG_RETENTION_MS);
  const { count } = await prisma.auditLog.deleteMany({ where: { createdAt: { lt: cutoff } } });
  logger.info(`Audit log cleanup: deleted ${count} rows older than ${cutoff.toISOString()}`);
}, { connection });

auditLogCleanupWorker.on('failed', (job, err) => {
  logger.error(`Audit log cleanup job ${job?.id} failed: ${err.message}`);
});

// ─── Crons y warmup ──────────────────────────────────────────────────────────

// Todos los crons corren de madrugada hora Colombia (baja demanda de usuarios), escalonados
// entre sí para no competir por la misma base de datos.
const BOGOTA_TZ = 'America/Bogota';

export const setupRecurringJobs = async () => {
  logger.info('Setting up recurring dataset import jobs (every 24h)');

  // Dataset import — 3:00 a.m.
  await datasetImportQueue.upsertJobScheduler(
    'daily-import',
    { pattern: '0 3 * * *', tz: BOGOTA_TZ },
    { name: 'daily-import', data: {} }
  );

  // Entidades: todos los domingos, 3:30 a.m. (pueden aparecer nuevas alcaldías o entidades)
  await entitiesQueue.upsertJobScheduler(
    'weekly-entities',
    { pattern: '30 3 * * 0', tz: BOGOTA_TZ },
    { name: 'weekly-entities', data: {} }
  );

  // Departamentos y ciudades: primer día de cada mes, 4:00 a.m. (casi nunca cambian)
  await departmentsQueue.upsertJobScheduler(
    'monthly-departments',
    { pattern: '0 4 1 * *', tz: BOGOTA_TZ },
    { name: 'monthly-departments', data: {} }
  );

  // Audit log cleanup — todos los días 4:30 a.m., después de que el import nocturno termine
  await auditLogCleanupQueue.upsertJobScheduler(
    'daily-audit-log-cleanup',
    { pattern: '30 4 * * *', tz: BOGOTA_TZ },
    { name: 'daily-audit-log-cleanup', data: {} }
  );

  // Warmup: si las tablas están vacías al arrancar, disparar cascada completa
  const departmentCount = await prisma.department.count();
  if (departmentCount === 0) {
    logger.info('Territorial tables empty — triggering cascade sync in background');
    await departmentsQueue.add('initial-warmup', {}, { priority: 1 });
  }
};
