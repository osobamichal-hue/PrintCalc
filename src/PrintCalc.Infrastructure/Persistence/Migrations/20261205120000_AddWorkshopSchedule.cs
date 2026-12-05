using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PrintCalc.Infrastructure.Persistence;

#nullable disable

namespace PrintCalc.Infrastructure.Persistence.Migrations
{
    [DbContext(typeof(AppDbContext))]
    [Migration("20261205120000_AddWorkshopSchedule")]
    public partial class AddWorkshopSchedule : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ShopStatus",
                table: "Printers",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "NozzleTempC",
                table: "Printers",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "BedTempC",
                table: "Printers",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ChamberTempC",
                table: "Printers",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "MaintenanceDue",
                table: "Printers",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MaintenanceNote",
                table: "Printers",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "DueDate",
                table: "Orders",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "PrinterId",
                table: "Orders",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ScheduledStart",
                table: "Orders",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "PrintStartedAt",
                table: "Orders",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Orders_PrinterId",
                table: "Orders",
                column: "PrinterId");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Orders_PrinterId",
                table: "Orders");

            migrationBuilder.DropColumn(name: "DueDate", table: "Orders");
            migrationBuilder.DropColumn(name: "PrinterId", table: "Orders");
            migrationBuilder.DropColumn(name: "ScheduledStart", table: "Orders");
            migrationBuilder.DropColumn(name: "PrintStartedAt", table: "Orders");

            migrationBuilder.DropColumn(name: "ShopStatus", table: "Printers");
            migrationBuilder.DropColumn(name: "NozzleTempC", table: "Printers");
            migrationBuilder.DropColumn(name: "BedTempC", table: "Printers");
            migrationBuilder.DropColumn(name: "ChamberTempC", table: "Printers");
            migrationBuilder.DropColumn(name: "MaintenanceDue", table: "Printers");
            migrationBuilder.DropColumn(name: "MaintenanceNote", table: "Printers");
        }
    }
}
