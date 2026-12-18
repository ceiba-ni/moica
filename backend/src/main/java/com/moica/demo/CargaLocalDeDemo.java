package com.moica.demo;

import com.moica.comun.almacenamiento.PropiedadesDeAlmacenamiento;
import com.moica.demo.repository.DemoRepository;
import com.moica.demo.service.DemoService;
import org.slf4j.LoggerFactory;
import org.springframework.boot.Banner;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.flyway.autoconfigure.FlywayAutoConfiguration;
import org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration;
import org.springframework.boot.jdbc.autoconfigure.DataSourceTransactionManagerAutoConfiguration;
import org.springframework.boot.jdbc.autoconfigure.JdbcTemplateAutoConfiguration;
import org.springframework.boot.transaction.autoconfigure.TransactionAutoConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@ImportAutoConfiguration({
  DataSourceAutoConfiguration.class,
  DataSourceTransactionManagerAutoConfiguration.class,
  JdbcTemplateAutoConfiguration.class,
  TransactionAutoConfiguration.class,
  FlywayAutoConfiguration.class
})
@EnableConfigurationProperties({PropiedadesDeDemo.class, PropiedadesDeAlmacenamiento.class})
@Import({DemoService.class, DemoRepository.class})
public class CargaLocalDeDemo {
  public static void ejecutar() {
    var entorno = System.getenv();
    String host = entorno.getOrDefault("MOICA_DB_HOST", "localhost");
    String base = entorno.getOrDefault("MOICA_DB_NOMBRE", "");
    if ((!host.equals("localhost") && !host.equals("127.0.0.1"))
        || !base.matches("[a-zA-Z_][a-zA-Z0-9_]{0,62}")) {
      throw new IllegalArgumentException("La carga de demo requiere un destino PostgreSQL local.");
    }
    // Flyway y el seeder comparten el DataSource del puerto interno de PostgreSQL.
    String jdbc = "jdbc:postgresql://127.0.0.1:5432/" + base;
    var aplicacion =
        new SpringApplicationBuilder(CargaLocalDeDemo.class)
            .web(WebApplicationType.NONE)
            .bannerMode(Banner.Mode.OFF);
    try (var contexto =
        aplicacion.run(
            "--spring.datasource.url=" + jdbc,
            "--spring.datasource.hikari.jdbc-url=" + jdbc,
            "--moica.seed.demo.enabled=true")) {
      cargarCatalogo(contexto.getBean(DemoService.class));
    }
  }

  static void cargarCatalogo(DemoService demo) {
    var resumen = demo.sincronizarConCalificaciones();
    LoggerFactory.getLogger(CargaLocalDeDemo.class).info("Demo sincronizada: {}", resumen);
  }

  @Bean
  PasswordEncoder codificadorDeClaves() {
    return new BCryptPasswordEncoder();
  }
}
