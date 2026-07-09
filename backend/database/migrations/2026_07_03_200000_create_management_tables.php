<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('users', 'role')) {
            Schema::table('users', function (Blueprint $table) {
                $table->string('role')->default('viewer')->after('email');
            });
        }

        if (! Schema::hasTable('settings')) {
            Schema::create('settings', function (Blueprint $table) {
                $table->id();
                $table->string('key')->unique();
                $table->text('value')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('incidents')) {
            Schema::create('incidents', function (Blueprint $table) {
                $table->id();
                $table->foreignId('site_id')->nullable()->constrained()->nullOnDelete();
                $table->string('title');
                $table->text('description')->nullable();
                $table->string('severity')->default('medium');
                $table->string('status')->default('open');
                $table->timestamp('resolved_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('documents')) {
            Schema::create('documents', function (Blueprint $table) {
                $table->id();
                $table->string('title');
                $table->string('category')->default('general');
                $table->text('content')->nullable();
                $table->string('url')->nullable();
                $table->string('version')->default('1.0');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('maintenance_windows')) {
            Schema::create('maintenance_windows', function (Blueprint $table) {
                $table->id();
                $table->string('title');
                $table->text('description')->nullable();
                $table->dateTime('starts_at');
                $table->dateTime('ends_at');
                $table->string('status')->default('scheduled');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('runbooks')) {
            Schema::create('runbooks', function (Blueprint $table) {
                $table->id();
                $table->string('title');
                $table->string('category')->default('operations');
                $table->text('content');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('contracts')) {
            Schema::create('contracts', function (Blueprint $table) {
                $table->id();
                $table->string('name');
                $table->string('vendor');
                $table->decimal('amount', 12, 2)->nullable();
                $table->string('currency')->default('KRW');
                $table->date('starts_at');
                $table->date('ends_at');
                $table->unsignedSmallInteger('renewal_alert_days')->default(30);
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('backup_records')) {
            Schema::create('backup_records', function (Blueprint $table) {
                $table->id();
                $table->foreignId('site_id')->nullable()->constrained()->nullOnDelete();
                $table->string('name');
                $table->string('type')->default('full');
                $table->string('size')->nullable();
                $table->string('status')->default('success');
                $table->dateTime('backed_up_at');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('deployments')) {
            Schema::create('deployments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('site_id')->nullable()->constrained()->nullOnDelete();
                $table->string('version');
                $table->string('environment')->default('production');
                $table->string('status')->default('success');
                $table->timestamp('deployed_at')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('servers')) {
            Schema::create('servers', function (Blueprint $table) {
                $table->id();
                $table->string('name');
                $table->string('host');
                $table->string('type')->default('virtual');
                $table->string('status')->default('online');
                $table->string('region')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('notification_rules')) {
            Schema::create('notification_rules', function (Blueprint $table) {
                $table->id();
                $table->string('name');
                $table->string('type');
                $table->json('config')->nullable();
                $table->boolean('enabled')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('notifications')) {
            Schema::create('notifications', function (Blueprint $table) {
                $table->id();
                $table->string('title');
                $table->text('message');
                $table->string('type')->default('alert');
                $table->foreignId('site_id')->nullable()->constrained()->nullOnDelete();
                $table->timestamp('read_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('notification_rules');
        Schema::dropIfExists('servers');
        Schema::dropIfExists('deployments');
        Schema::dropIfExists('backup_records');
        Schema::dropIfExists('contracts');
        Schema::dropIfExists('runbooks');
        Schema::dropIfExists('maintenance_windows');
        Schema::dropIfExists('documents');
        Schema::dropIfExists('incidents');
        Schema::dropIfExists('settings');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('role');
        });
    }
};
