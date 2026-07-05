exports.up = function(knex) {
    return knex.schema
        .createTable('uzivatele', table => {
            table.increments('id').primary();
            table.string('jmeno').notNullable();
            table.string('email').notNullable().unique();
            table.string('heslo_hash').notNullable();
            table.string('role').defaultTo('zakaznik');
            table.datetime('locked_until').nullable();
            table.integer('failed_login_attempts').defaultTo(0);
            table.timestamps(true, true);
        })
        .createTable('promo_kody', table => {
            table.increments('id').primary();
            table.string('kod', 10).notNullable().unique();
            table.integer('sleva').notNullable().defaultTo(15);
            table.string('urceno_pro').notNullable(); 
            table.boolean('pouzito').defaultTo(false);
            table.timestamps(true, true);
        })
        .createTable('rezervace', table => {
            table.increments('id').primary();
            table.string('jmeno').notNullable();
            table.string('email').notNullable();
            table.string('telefon').notNullable();
            table.string('trasa').notNullable();
            table.date('datum').notNullable();
            table.string('cas').nullable(); 
            table.integer('pocet_dospele').defaultTo(0);
            table.integer('pocet_stredni').defaultTo(0);
            table.integer('pocet_detske').defaultTo(0);
            table.integer('helmy').defaultTo(0);
            table.integer('zamky').defaultTo(0);
            table.string('cislo_op').nullable(); 
            table.boolean('vyvoz').defaultTo(false);
            table.integer('vyvoz_osob').defaultTo(0);
            table.integer('cena_celkem').defaultTo(0);
            table.text('poznamka').nullable();
            table.text('fotky_poskozeni', 'longtext').nullable(); 
            table.string('uplatneny_promo_kod').nullable(); 
            table.string('stav').defaultTo('nova'); 
            table.string('stav_potvrzeni').defaultTo('Nepotvrzeno');
            table.text('podpis').nullable();
            table.datetime('vytvoreno_kdy').notNullable();
            table.string('upraveno_kdy').nullable(); 
            table.bigInteger('zamitnuto_kdy').nullable(); 
        })
        .createTable('refresh_tokens', table => {
            table.increments('id').primary();
            table.integer('user_id').unsigned().references('id').inTable('uzivatele').onDelete('CASCADE');
            table.string('token_hash').notNullable();
            table.boolean('revoked').defaultTo(false);
            table.datetime('expires_at').notNullable();
        })
        .createTable('k_vyzvednuti', table => {
            table.increments('id').primary();
            table.integer('orderId').unsigned().references('id').inTable('rezervace').onDelete('CASCADE');
            table.string('vydal').notNullable();
            table.bigInteger('timestamp_vydani').notNullable();
        })
        .createTable('historie', table => {
            table.increments('id').primary();
            table.integer('orderId').unsigned();
            table.string('jmeno').notNullable();
            table.string('trasa').notNullable();
            table.string('datum').notNullable();
            table.integer('celkovy_pocet_kolobezek').defaultTo(0);
            table.string('vydal').notNullable();
            table.bigInteger('timestamp_vydani').notNullable();
            table.string('vyzvedl').notNullable();
            table.bigInteger('timestamp_vyzvednuti').notNullable();
        })
        .createTable('historie_uprav', table => {
            table.increments('id').primary();
            table.string('username').notNullable();
            table.string('akce').notNullable();
            table.text('detaily').nullable();
            table.bigInteger('timestamp').notNullable();
        })
        .createTable('smeny', table => {
            table.increments('id').primary();
            table.string('username').notNullable();
            table.string('dateFormatted').notNullable();
            table.bigInteger('timestamp_in').notNullable();
            table.bigInteger('timestamp_out').nullable();
        })
        .createTable('planovani', table => {
            table.increments('id').primary();
            table.integer('orderId').unsigned().references('id').inTable('rezervace').onDelete('CASCADE');
            table.string('planDate').notNullable();
            table.string('zona').notNullable();
            table.string('slot').notNullable();
            table.string('username').notNullable();
        })
        .createTable('kolobezky_flotila', table => {
            table.increments('id').primary();
            table.string('nazev').notNullable();
            table.string('kategorie').notNullable();
            table.string('qr_kod').unique().notNullable(); 
            table.boolean('aktivni').defaultTo(true);
        })
        .createTable('servisni_historie', table => {
            table.increments('id').primary();
            table.integer('kolobezka_id').unsigned().notNullable().references('id').inTable('kolobezky_flotila').onDelete('CASCADE');
            table.string('mechanik').notNullable();
            table.text('popis_opravy').notNullable();
            table.text('fotky', 'longtext').nullable(); 
            table.timestamp('datum_servisu').defaultTo(knex.fn.now());
        })
        .createTable('planovani_auta', table => {
            table.increments('id').primary();
            table.string('planDate').notNullable();
            table.string('username').notNullable();
            table.string('carId').notNullable();
        })
        .createTable('cenik', table => {
            table.increments('id').primary();
            table.string('typ').notNullable();
            table.string('polozka').notNullable();
            table.integer('cena').defaultTo(0);
            table.text('poznamka').nullable();
        })
        .createTable('ucetnictvi_naklady', table => {
            table.increments('id').primary();
            table.string('datum').notNullable();
            table.string('typ_nakladu').notNullable(); 
            table.string('kategorie').notNullable();
            table.string('popis').notNullable();
            table.decimal('castka', 12, 2).notNullable(); 
            table.decimal('zaklad_dph', 12, 2).defaultTo(0);
            table.integer('sazba_dph').defaultTo(0);
            table.string('dodavatel').nullable();
            table.string('cislo_dokladu').nullable();
            table.string('zadal_kdo').notNullable();
            table.timestamps(true, true);
            table.string('stredisko').nullable();
            table.date('datum_zdpp').nullable();
            table.date('datum_splatnosti').nullable();
            table.string('zpusob_uhrady').nullable();
            table.string('vs').nullable();
            table.string('priloha').nullable();
        });
};

exports.down = function(knex) {
    return knex.schema
        .dropTableIfExists('ucetnictvi_naklady')
        .dropTableIfExists('servisni_historie')
        .dropTableIfExists('cenik')
        .dropTableIfExists('kolobezky_flotila')
        .dropTableIfExists('planovani')
        .dropTableIfExists('smeny')
        .dropTableIfExists('historie_uprav')
        .dropTableIfExists('historie')
        .dropTableIfExists('k_vyzvednuti')
        .dropTableIfExists('refresh_tokens')
        .dropTableIfExists('rezervace')
        .dropTableIfExists('promo_kody')
        .dropTableIfExists('planovani_auta')
        .dropTableIfExists('uzivatele');
};