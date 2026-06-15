// src/database/database.module.ts
/**
 * Module: DatabaseModule (Global)
 * Purpose: Provide a global Postgres connection via TypeORM
 * Deps: @nestjs/typeorm, typeorm, pg, @nestjs/config
 */
import { Global, Module } from '@nestjs/common';
import { ConfigService, ConfigModule } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService): TypeOrmModuleOptions => {
        const sslEnabled =
          config.get<string>('DATABASE_SSL_ENABLED') === 'true';
        const rejectUnauthorized =
          config.get<string>('DATABASE_REJECT_UNAUTHORIZED') === 'true';

        return {
          type: 'postgres',
          host: config.get<string>('DATABASE_HOST', 'localhost'),
          port: Number(config.get<string>('DATABASE_PORT', '5432')),
          username: config.get<string>('DATABASE_USERNAME', 'root'),
          password: config.get<string>('DATABASE_PASSWORD', 'secret'),
          database: config.get<string>('DATABASE_NAME', 'postgres'),
          autoLoadEntities: true,
          synchronize: config.get<string>('DATABASE_SYNCHRONIZE') === 'true',
          logging: config.get<string>('NODE_ENV') !== 'production',
          ssl: sslEnabled ? { rejectUnauthorized } : false,
          extra: {
            max: Number(config.get<string>('DATABASE_MAX_CONNECTIONS', '20')),
            // Set PostgreSQL timezone to UTC to prevent automatic conversion
            // This ensures timestamp values are stored/retrieved as-is without timezone conversion
            timezone: 'UTC',
          },
        };
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
