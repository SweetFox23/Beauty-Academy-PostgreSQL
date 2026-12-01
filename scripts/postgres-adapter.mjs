const binding = Symbol("postgres-statement");

export function postgresAdapter(pool) {
  const queryRunner = (runner, entry) => runner.query(entry.text, entry.values);
  const run = (result) => ({ meta: { changes: result.rowCount } });
  return {
    prepare(source) {
      // The application uses fixed SQL strings. User values always go through
      // the PostgreSQL driver's parameter binding and never enter the SQL text.
      let index = 0;
      const text = source.replace(/\?/g, () => "$" + ++index);
      return {
        bind(...values) {
          if (values.length !== index)
            throw new Error("Incorrect SQL parameter count.");
          const entry = { text, values };
          return {
            [binding]: entry,
            async first() {
              return (await queryRunner(pool, entry)).rows[0] ?? null;
            },
            async all() {
              return { results: (await queryRunner(pool, entry)).rows };
            },
            async run() {
              return run(await queryRunner(pool, entry));
            },
          };
        },
      };
    },

    async batch(statements) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const results = [];
        for (const item of statements)
          results.push(run(await queryRunner(client, item[binding])));
        await client.query("COMMIT");
        return results;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
